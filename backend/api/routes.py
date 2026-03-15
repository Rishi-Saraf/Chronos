from fastapi import APIRouter, HTTPException, Body
from backend.models.task import Goal, Task
from backend.models.nlc import NaturalLanguageConstraint, resolve_nlc_slots
from backend.models.profile import apply_nlc_to_profile
from backend.models.schedule import ScheduleGenerationRequest, ScheduleBlock
from backend.agents.agent_b import decompose_goal
from backend.agents.agent_c import parse_natural_language_constraint
from backend.agents.chat_agent import handle_chat_intent
from backend.solver.pipeline import generate_schedule

router = APIRouter()

@router.post("/onboard/goals")
async def onboard_goals(goal: Goal):
    """
    Agent B: Decompose a single raw goal into a DAG of sub-tasks.
    Runs once per goal in the onboarding flow.
    """
    try:
        decomposition = decompose_goal(
            goal_id             = goal.id or "unknown",
            goal_text           = goal.raw_text,
            domain              = goal.domain.value,
            priority            = goal.priority,
            deadline_days       = goal.deadline_days or 56,
            constraints_summary = goal.constraints_summary or "",
        )
        # Return as model_dump for JSON compatibility
        return {"status": "success", "decomposition": decomposition.model_dump()}
    except Exception as e:
        print(f"Goal Decomposition Error: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/onboard/constraints")
async def onboard_constraints(
    constraint_text: str  = Body(..., embed=True),
    anchor_tasks   : list = Body(default=[]),
):
    """
    Agent C: Converts free-text constraints into NLC representations.
    """
    try:
        parsed = parse_natural_language_constraint(
            raw_text     = constraint_text,
            anchor_tasks = anchor_tasks,
        )
        return {"status": "success", "parsed_constraint": parsed}
    except Exception as e:
        print(f"Constraint Parsing Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/onboard/upload")
async def onboard_upload(payload: dict = None):
    """
    Agent A: Extracts anchor events from a schedule image.
    Currently uses mock data if USE_MOCK_VISION = True.
    """
    from backend.agents.pipeline import to_anchor_task, extract_schedule_from_image
    events = extract_schedule_from_image()
    anchors = [to_anchor_task(e) for e in events]
    return {"status": "success", "anchor_tasks": anchors}

@router.post("/generate-schedule")
async def api_generate_schedule(req: ScheduleGenerationRequest):
    """
    Final solver orchestration. Merges all inputs and runs the 4-pass solver.
    """
    try:
        all_tasks = []
        
        # 1. Convert all sub-tasks from goals into Task objects
        all_decomposed_tasks = []
        for goal in req.goals:
            # Check for empty results from Agent B
            if not goal.sub_tasks:
                print(
                    f"[Pipeline] WARNING: Agent B returned no tasks "
                    f"for goal '{goal.raw_text}'. "
                    f"This goal will not appear in the schedule."
                )
                continue

            for st in goal.sub_tasks:
                # Convert SubTaskSchema to Task
                # 1 hour = 4 slots (15 min each)
                # 1 day = 96 slots
                task_obj = Task(
                    id=st.id,
                    title=st.title,
                    goal_id=goal.id if goal.id else "unknown",
                    goal_domain=goal.domain,
                    duration_slots=int(st.duration_hours * 4),
                    deadline_slot=int(st.deadline_days_from_now * 96),
                    priority=goal.priority * st.priority_within_goal,
                    flexibility=st.flexibility,
                    dependencies=st.dependencies,
                    tlx={
                        "mental_demand": st.cognitive_load_hint.mental,
                        "physical_demand": st.cognitive_load_hint.physical,
                        "temporal_demand": st.cognitive_load_hint.temporal,
                        "effort": st.cognitive_load_hint.effort,
                        "frustration": st.cognitive_load_hint.frustration
                    }
                )
                all_decomposed_tasks.append(task_obj)
        
        # 2. Filter to current week only
        SLOTS_PER_WEEK = 672  # 7 days * 96 slots/day

        def get_week1_tasks(all_tasks: list) -> list:
            """
            Only return tasks whose deadline falls within
            week 1 (slots 0-672). These are the only tasks
            the solver should handle right now.
            """
            return [
                t for t in all_tasks
                if not t.is_anchor
                and t.deadline_slot <= SLOTS_PER_WEEK
            ]

        from backend.agents.pipeline import to_anchor_task
        anchor_tasks = []
        for a in req.anchors:
            if isinstance(a, dict):
                anchor_tasks.append(Task(**to_anchor_task(a)))
            else:
                anchor_tasks.append(a)
        for a in anchor_tasks:
            if a.assigned_start is None:
                print(
                    f"[Pipeline] WARNING: anchor '{a.id}' "
                    f"has no assigned_start - won't block slots"
                )

        week1_tasks = get_week1_tasks(all_decomposed_tasks)
        solver_input = anchor_tasks + week1_tasks

        # Log what's being passed to the solver
        print(
            f"[Pipeline] Decomposed: {len(all_decomposed_tasks)} "
            f"total tasks, {len(week1_tasks)} in week 1"
        )
        if all_decomposed_tasks and not week1_tasks:
            for t in all_decomposed_tasks[:5]:
                print(
                    f"  '{t.title}': deadline_slot={t.deadline_slot}"
                    f" (day {t.deadline_slot // 96})"
                )
            print(
                "[Pipeline] WARNING: All tasks filtered out. "
                "Agent B deadline_days_from_now all > 7."
            )

        # 3. Resolve and Apply Constraints to Profile
        for nlc in req.constraints:
            nlc.resolved_slots = resolve_nlc_slots(nlc, solver_input, req.profile)
            apply_nlc_to_profile(nlc, req.profile)
            
        # 4. Run Solver Pipeline
        print(f"Solver Start: {len(solver_input)} total tasks ({len(anchor_tasks)} anchors)")
        schedule = generate_schedule(solver_input, req.profile)
        print(f"Solver End: {len(schedule)} assignments")
        
        if not schedule:
            print("SOLVER FAILED: Empty schedule returned")
            raise HTTPException(
                status_code=400, 
                detail="Solver could not find a valid slot for your tasks. Try fewer goals or more flexible constraints."
            )
            
        return {"status": "success", "schedule": schedule}
    except HTTPException as he:
        print(f"HTTP Error: {he.detail}")
        raise he
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/chat")
async def chat(message: str = Body(...), current_schedule: list = Body(...)):
    """
    Agent D: Live chat query routing and schedule re-optimization.
    """
    result = handle_chat_intent(message, current_schedule)
    return {"status": "success", "response": result}

@router.get("/schedule")
async def get_schedule():
    """
    Returns the solver's output ScheduleBlock format.
    Mock endpoint until end-to-end integration is fully wired.
    """
    return {"status": "success", "schedule": []}
