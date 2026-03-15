import os
import json
from openai import OpenAI
from collections import deque
from backend.models.task import (
    GoalDecompositionSchema, SubTaskSchema
)

client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))
MODEL = "gpt-4o-mini"

# ---------------------------------------------
# SYSTEM PROMPT
# ---------------------------------------------

SYSTEM_PROMPT = """
You are a goal decomposition engine for a scheduling app.
Break the user's goal into concrete, schedulable sub-tasks
that span the FULL duration of the goal.

============================================
CRITICAL - EVENTS ARE DEADLINES, NOT TASKS
============================================

If the goal has a culminating event (race, exam, launch,
submission, competition, presentation):
  THE EVENT IS A DEADLINE. NEVER SCHEDULE IT AS A TASK.

  [x] WRONG: sub-task "Run the marathon"
  [v] RIGHT: sub-tasks are training runs leading up to it

  [x] WRONG: sub-task "Sit the CAT exam"
  [v] RIGHT: sub-tasks are study sessions leading up to it

  [x] WRONG: sub-task "Launch the app"
  [v] RIGHT: sub-tasks are build tasks leading up to it

Set is_goal_event=false on ALL sub-tasks.
The event itself must not appear at all.

============================================
MULTI-WEEK PLANS
============================================

Training plans and projects span multiple weeks.
Use deadline_days_from_now to spread tasks:
  Week 1 tasks -> deadline_days_from_now 1-7
  Week 2 tasks -> deadline_days_from_now 8-14
  Week 3 tasks -> deadline_days_from_now 15-21
  ...and so on up to the goal deadline.

Return 2-4 tasks per week. Do NOT collapse the whole
plan into week 1.

============================================
HABIT AND SKILL GOALS (no fixed end date)
============================================

Goals like "do competitive programming", "learn
guitar", "read more books", "exercise daily" have
no culminating event and no fixed deadline.

For these goals:
  goal_type   : "habit"
  total_weeks : 4   # default to 4 weeks
  deadline_days: treat as 28 if not specified

CRITICAL: Week 1 tasks must have
deadline_days_from_now of 7 or less.
The scheduler only shows week 1 tasks initially.
If ALL tasks have deadline_days_from_now > 7,
NOTHING gets scheduled in week 1 and the goal
appears to have been ignored.

For habit goals, generate week 1 tasks immediately
with concrete, specific sessions:

[x] WRONG for "Do competitive programming":
  "Practice competitive programming"
    deadline_days_from_now: 14
    # nothing in week 1, goal invisible

[v] CORRECT for "Do competitive programming":
  Week 1, Day 1: "Set up Codeforces account and
    solve 3 easy problems"
    deadline_days_from_now: 2
    duration_hours: 1.5
    cognitive_load_hint: mental=0.8, physical=0.0,
      temporal=0.6, effort=0.7, frustration=0.4

  Week 1, Day 3: "Solve 2 medium Codeforces
    problems (arrays/strings)"
    deadline_days_from_now: 4
    duration_hours: 2.0

  Week 1, Day 5: "Solve 2 medium problems +
    review editorial for one you couldn't solve"
    deadline_days_from_now: 6
    duration_hours: 2.0

  Week 1, Day 7: "Participate in a Codeforces
    Div 3 or Div 4 contest"
    deadline_days_from_now: 7
    duration_hours: 2.5

Make week 1 tasks specific and actionable.
"Practice competitive programming" is not a task.
"Solve 3 Codeforces Div 3 problems on arrays" is.

--------------------------------------------
TLX SCORING - PHYSICAL GOALS
--------------------------------------------

Running, gym, cycling = HIGH physical, LOW mental.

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

  Planning / research:
    mental=0.6, physical=0.0, temporal=0.4,
    effort=0.5, frustration=0.3

============================================
ATOMICITY
============================================

Each task must be completable in one sitting.
Min: 0.25h. Max: 4.0h.
A marathon takes 4+ hours - another reason it must
never be a sub-task.

NEVER CREATE SUMMARY TASKS
--------------------------

A task title must describe ONE specific session.
If the title contains any of these patterns,
it is a summary and must be split:

  "X runs"       -> split into X separate run tasks
  "X sessions"   -> split into X separate tasks
  "Week N training" -> split into individual sessions
  "3x", "4x"     -> split into individual sessions

[x] WRONG - this is a summary, not a task:
  "Complete Week 1 Training (3 runs)"
  duration_hours: 4.0

[v] CORRECT - these are atomic tasks:
  "Easy run - 30 minutes"
    week_number: 1
    deadline_days_from_now: 2
    duration_hours: 0.5
    cognitive_load_hint:
      mental=0.1, physical=0.4,
      temporal=0.3, effort=0.3, frustration=0.1

  "Tempo run - 5km"
    week_number: 1
    deadline_days_from_now: 4
    duration_hours: 0.75
    cognitive_load_hint:
      mental=0.2, physical=0.7,
      temporal=0.6, effort=0.6, frustration=0.2

  "Long run - 8km"
    week_number: 1
    deadline_days_from_now: 7
    duration_hours: 1.25
    cognitive_load_hint:
      mental=0.2, physical=0.9,
      temporal=0.7, effort=0.8, frustration=0.2

Each run is a separate task on a separate day.
They must have different deadline_days_from_now
values spread across the week.

============================================
ONE-TIME PREPARATION TASKS
============================================

Tasks like buying gear, doing research, creating a
plan, or setting up tools are ONE-TIME preparation
tasks. They must always be:

  deadline_days_from_now : 1 or 2
  week_number            : 1
  flexibility            : 0.2 to 0.4
  duration_hours         : 0.5 to 1.5
  dependencies           : []   <- nothing depends on these first

They must come BEFORE any execution tasks that need
them. Do not give them the same deadline as the
recurring weekly sessions.

[x] WRONG:
  "Purchase running shoes"
    deadline_days_from_now: 7
    flexibility: 0.9

[v] CORRECT:
  "Purchase running shoes"
    deadline_days_from_now: 1
    flexibility: 0.3

============================================
DEPENDENCIES
============================================

Only add dependencies that are logically necessary.
The first task (planning/research) must come first.
Everything else depends on it or follows it.
No cycles. Ever.
"""

# ---------------------------------------------
# COT PROMPT (Call 1 - reasoning pass)
# ---------------------------------------------

COT_PROMPT = """
Goal: "{goal_text}"
Domain: {domain}
Deadline: {deadline_days} days from now
Constraints: {constraints_summary}

Before producing the task list, reason through:

1. GOAL TYPE: training_plan / project / habit / event_prep?

2. EVENT CHECK: Is there a culminating event?
   If yes   name it and confirm it will NOT be a sub-task.

3. WEEK STRUCTURE: How many weeks does this span?
   List 2 4 tasks per week with their deadline_days_from_now.

4. TLX SCORES: For each task type, what are the correct
   mental vs physical values? Be explicit.

5. FIRST TASK: What must happen in days 1 2?
   Everything else depends on or follows it.

Think carefully. This reasoning drives the task list.
"""

# ---------------------------------------------
# SCHEMA PROMPT (Call 2   structured output)
# ---------------------------------------------

SCHEMA_PROMPT = """
Using your reasoning, produce the structured task list.

Goal: "{goal_text}"
Goal ID: {goal_id}
Domain: {domain}
Deadline: {deadline_days} days from now
Constraints: {constraints_summary}

Your reasoning:
{cot_reasoning}

Rules:
- is_goal_event=false on every task
- Deadlines spread across full {deadline_days} days
- Physical tasks: physical >= 0.7 for hard sessions
- First task: planning/research at deadline_days_from_now 1 or 2
- No cycles in dependencies
"""

# ---------------------------------------------
# CYCLE DETECTION
# ---------------------------------------------

def has_cycle(sub_tasks: list) -> tuple[bool, list[str]]:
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

# ---------------------------------------------
# MAIN FUNCTION
# ---------------------------------------------

def decompose_goal(
    goal_id             : str,
    goal_text           : str,
    domain              : str     = "Personal",
    priority            : float   = 0.5,
    deadline_days       : int     = 56,
    constraints_summary : str     = "",
    max_retries         : int     = 3,
) -> GoalDecompositionSchema:

    if not deadline_days:
        deadline_days = 56   # default 8 weeks

    errors = []

    for attempt in range(1, max_retries + 1):

        # -- Call 1: CoT reasoning ---------------------
        cot_messages = [
            {"role": "system",  "content": SYSTEM_PROMPT},
            {"role": "user",    "content": COT_PROMPT.format(
                goal_text           = goal_text,
                domain              = domain,
                deadline_days       = deadline_days,
                constraints_summary = constraints_summary,
            )},
        ]
        if errors:
            cot_messages.append({
                "role": "user",
                "content": "Previous attempt failed with these "
                           "errors. Fix them:\n" +
                           "\n".join(f"- {e}" for e in errors)
            })

        try:
            cot = client.chat.completions.create(
                model       = MODEL,
                messages    = cot_messages,
                temperature = 0.3,
                max_tokens  = 1000,
            )
            reasoning = cot.choices[0].message.content

            # -- Call 2: Structured output -----------------
            schema_messages = [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user",   "content": SCHEMA_PROMPT.format(
                    goal_text           = goal_text,
                    goal_id             = goal_id,
                    domain              = domain,
                    deadline_days       = deadline_days,
                    constraints_summary = constraints_summary,
                    cot_reasoning       = reasoning,
                )},
            ]

            schema_completion = client.beta.chat.completions.parse(
                model           = MODEL,
                messages        = schema_messages,
                response_format = GoalDecompositionSchema,
                temperature     = 0.0,
            )
            result = schema_completion.choices[0].message.parsed

            if result is None:
                raise ValueError("Parsed result was None")

            # Cycle detection
            cyclic, cycle_nodes = has_cycle(result.sub_tasks)
            if cyclic:
                raise ValueError(
                    f"Dependency cycle involving: {cycle_nodes}. "
                    f"Fix the dependency chain   no cycles allowed."
                )

            print(
                f"[Agent B] [v] '{goal_text}'   "
                f"{len(result.sub_tasks)} tasks across "
                f"{result.total_weeks} weeks (attempt {attempt})"
            )
            return result

        except Exception as e:
            errors.append(str(e))
            print(f"[Agent B] [x] Attempt {attempt}: {e}")

    raise RuntimeError(
        f"Agent B failed after {max_retries} attempts "
        f"for goal '{goal_text}'. "
        f"Flag for manual entry."
    )
