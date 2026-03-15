import os
from openai import OpenAI
from collections import deque
from backend.models.task import GoalDecompositionSchema

client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))
MODEL = "gpt-4o-mini"

SYSTEM_PROMPT = """
You are a goal decomposition engine for a scheduling app.
Break the user's goal into concrete, schedulable sub-tasks
that span the FULL duration of the goal.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CRITICAL - EVENTS ARE DEADLINES, NOT TASKS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

If the goal has a culminating event (race, exam, launch,
submission, competition, presentation):
  THE EVENT IS A DEADLINE. NEVER SCHEDULE IT AS A TASK.

  - WRONG: sub-task "Run the marathon"
  - RIGHT: training runs leading up to it

  - WRONG: sub-task "Sit the CAT exam"
  - RIGHT: study sessions leading up to it

  - WRONG: sub-task "Launch the app"
  - RIGHT: build tasks leading up to it

Set is_goal_event=false on ALL sub-tasks.
The event itself must not appear at all.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NEVER CREATE SUMMARY TASKS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

A task title must describe ONE specific session.
Never create tasks like:
  - "Complete Week 1 Training (3 runs)"
  - "Week 2 sessions (4x)"
  - "Practice competitive programming"

Always split into individual sessions:
  - "Easy run - 30 minutes"        deadline: day 2
  - "Tempo run - 5km"              deadline: day 4
  - "Long run - 8km"               deadline: day 7

Each run, study session, or practice block is a
SEPARATE task with its own day and deadline.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MULTI-WEEK PLANS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Training plans and projects span multiple weeks.
Use deadline_days_from_now to spread tasks:
  Week 1 tasks -> deadline_days_from_now 1-7
  Week 2 tasks -> deadline_days_from_now 8-14
  Week 3 tasks -> deadline_days_from_now 15-21
  ...and so on up to the full deadline.

Return 2-4 individual tasks per week.
Do NOT collapse the whole plan into week 1.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
HABIT AND SKILL GOALS (no fixed end date)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Goals like "do competitive programming", "learn
guitar", "read more books" have no culminating event.

  goal_type   : "habit"
  total_weeks : 4
  deadline_days: treat as 28 if not specified

CRITICAL: Week 1 tasks must have
deadline_days_from_now <= 7. If ALL tasks have
deadline_days_from_now > 7, NOTHING gets scheduled
in week 1 and the goal is invisible to the user.

For "Do competitive programming":
  - WRONG: "Practice competitive programming" day 14
  - RIGHT:
    "Set up Codeforces, solve 3 easy problems" day 2
    "Solve 2 medium array problems" day 4
    "Solve 2 medium string problems" day 6
    "Participate in Div 3 contest" day 7

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ONE-TIME PREPARATION TASKS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Tasks like buying gear, research, creating a plan:
  deadline_days_from_now : 1 or 2
  week_number            : 1
  flexibility            : 0.2 to 0.4
  duration_hours         : 0.5 to 1.5

  - WRONG: "Purchase running shoes" deadline: 7
  - RIGHT: "Purchase running shoes" deadline: 1

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TLX SCORING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Running, gym, cycling = HIGH physical, LOW mental:
  Long run:
    mental=0.2, physical=0.9, temporal=0.7,
    effort=0.8, frustration=0.2
  Tempo run:
    mental=0.2, physical=0.7, temporal=0.6,
    effort=0.6, frustration=0.2
  Easy / recovery run:
    mental=0.1, physical=0.4, temporal=0.3,
    effort=0.3, frustration=0.1
  Strength / cross-training:
    mental=0.2, physical=0.6, temporal=0.4,
    effort=0.5, frustration=0.2
  Coding / studying / writing:
    mental=0.8, physical=0.0, temporal=0.6,
    effort=0.7, frustration=0.4
  Planning / research:
    mental=0.6, physical=0.0, temporal=0.4,
    effort=0.5, frustration=0.3

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ATOMICITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Each task = one session. Min: 0.25h. Max: 4.0h.
A marathon takes 4+ hours - it must NEVER be a task.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DEPENDENCIES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Only add necessary dependencies.
Planning task comes first. No cycles. Ever.
"""

COT_PROMPT = """
Goal: "{goal_text}"
Domain: {domain}
Deadline: {deadline_days} days from now
Constraints: {constraints_summary}

Before producing the task list, reason through:

1. GOAL TYPE: training_plan / project / habit / event_prep?

2. EVENT CHECK: Is there a culminating event?
   Name it and confirm it will NOT be a sub-task.

3. WEEK STRUCTURE: How many weeks? List 2-4 INDIVIDUAL
   tasks per week with their deadline_days_from_now.
   Each session = separate task. No summaries.

4. TLX SCORES: For each task type, state the correct
   mental vs physical values explicitly.

5. FIRST TASK: What must happen in days 1-2?

6. WEEK 1 CHECK: Confirm at least 2 tasks have
   deadline_days_from_now <= 7. If all tasks are > 7,
   the goal will be invisible in week 1.
"""

SCHEMA_PROMPT = """
Using your reasoning, produce the structured task list.

Goal: "{goal_text}"
Goal ID: {goal_id}
Domain: {domain}
Deadline: {deadline_days} days from now
Constraints: {constraints_summary}

Your reasoning:
{cot_reasoning}

Produce a JSON object:
{{
  "goal_id": "{goal_id}",
  "goal_type": "training_plan"|"project"|"habit"|"event_prep",
  "total_weeks": <number>,
  "sub_tasks": [
    {{
      "id": "{goal_id}_t1",
      "title": "<ONE specific session - no summaries>",
      "duration_hours": <0.25 to 4.0>,
      "deadline_days_from_now": <int >= 1>,
      "priority_within_goal": <0.0 to 1.0>,
      "flexibility": <0.0 to 1.0>,
      "dependencies": [],
      "week_number": <int >= 1>,
      "is_goal_event": false,
      "cognitive_load_hint": {{
        "mental": <0.0-1.0>,
        "physical": <0.0-1.0>,
        "temporal": <0.0-1.0>,
        "effort": <0.0-1.0>,
        "frustration": <0.0-1.0>
      }}
    }}
  ]
}}

HARD RULES:
- is_goal_event=false on every task
- No summary titles ("3 runs", "Week N training", "Nx")
- Deadlines spread across full {deadline_days} days
- At least 2 tasks with deadline_days_from_now <= 7
- Physical tasks: physical >= 0.7 for hard sessions
- First task at deadline_days_from_now 1 or 2
- Return ONLY the JSON. No preamble.
"""

def has_cycle(sub_tasks) -> tuple[bool, list[str]]:
    ids    = {t.id for t in sub_tasks}
    in_deg = {t.id: 0 for t in sub_tasks}
    adj    = {t.id: [] for t in sub_tasks}
    for t in sub_tasks:
        for dep in t.dependencies:
            if dep in ids:
                adj[dep].append(t.id)
                in_deg[t.id] += 1
    queue   = deque(n for n in in_deg if in_deg[n] == 0)
    visited = 0
    while queue:
        node = queue.popleft()
        visited += 1
        for neighbor in adj[node]:
            in_deg[neighbor] -= 1
            if in_deg[neighbor] == 0:
                queue.append(neighbor)
    if visited != len(ids):
        return True, [n for n in in_deg if in_deg[n] > 0]
    return False, []

def decompose_goal(
    goal_id             : str,
    goal_text           : str,
    domain              : str   = "Personal",
    priority            : float = 0.5,
    deadline_days       : int   = 56,
    constraints_summary : str   = "",
    max_retries         : int   = 3,
) -> GoalDecompositionSchema:

    if not deadline_days:
        deadline_days = 56

    errors = []

    for attempt in range(1, max_retries + 1):

        # Call 1 - CoT reasoning
        cot_messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": COT_PROMPT.format(
                goal_text           = goal_text,
                domain              = domain,
                deadline_days       = deadline_days,
                constraints_summary = constraints_summary,
            )},
        ]
        if errors:
            cot_messages.append({
                "role": "user",
                "content": (
                    "Previous attempt failed. Fix these errors:\n"
                    + "\n".join(f"- {e}" for e in errors)
                )
            })

        cot = client.chat.completions.create(
            model       = MODEL,
            messages    = cot_messages,
            temperature = 0.3,
            max_tokens  = 1200,
        )
        reasoning = cot.choices[0].message.content

        # Call 2 - Structured output
        try:
            schema_completion = client.beta.chat.completions.parse(
                model           = MODEL,
                messages        = [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user",   "content": SCHEMA_PROMPT.format(
                        goal_text           = goal_text,
                        goal_id             = goal_id,
                        domain              = domain,
                        deadline_days       = deadline_days,
                        constraints_summary = constraints_summary,
                        cot_reasoning       = reasoning,
                    )},
                ],
                response_format = GoalDecompositionSchema,
                temperature     = 0.0,
            )
            result = schema_completion.choices[0].message.parsed

            if result is None:
                raise ValueError("Parsed result was None")

            cyclic, cycle_nodes = has_cycle(result.sub_tasks)
            if cyclic:
                raise ValueError(
                    f"Dependency cycle: {cycle_nodes}. "
                    f"No cycles allowed."
                )

            week1 = [t for t in result.sub_tasks
                     if t.deadline_days_from_now <= 7]
            if not week1:
                raise ValueError(
                    f"No week-1 tasks generated "
                    f"(all deadline_days_from_now > 7). "
                    f"At least 2 tasks must have "
                    f"deadline_days_from_now <= 7 so they "
                    f"appear in the first week's schedule."
                )

            print(
                f"[Agent B] Correct '{goal_text}' -> "
                f"{len(result.sub_tasks)} tasks, "
                f"{len(week1)} in week 1, "
                f"across {result.total_weeks} weeks "
                f"(attempt {attempt})"
            )
            return result

        except Exception as e:
            errors.append(str(e))
            print(f"[Agent B] Error Attempt {attempt}: {e}")

    raise RuntimeError(
        f"Agent B failed after {max_retries} attempts "
        f"for goal '{goal_text}'. Flag for manual entry."
    )
