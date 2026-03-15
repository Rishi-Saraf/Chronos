# AGENTS.md — Chronos Multi-Agent Orchestration

> Antigravity reads this file alongside GEMINI.md.
> This file defines which agents exist, what they own,
> how they communicate, and when to spawn them.

---

## AGENT ROSTER

Chronos runs four specialized agents. Each has a strict ownership boundary.
No agent should perform tasks owned by another agent.

```
┌─────────────────────────────────────────────────────────────┐
│  AGENT A    Schedule Extraction      backend/agents/agent_a  │
│  AGENT B    Goal Decomposition       backend/agents/agent_b  │
│  AGENT C    NLC Parser               backend/agents/agent_c  │
│  AGENT D    Chat Re-optimization     backend/agents/chat_agent│
└─────────────────────────────────────────────────────────────┘
```

---

## AGENT A — SCHEDULE EXTRACTION

**Role:** Reads the user's uploaded schedule image and extracts structured
anchor events. It is the only agent that touches vision/multimodal inputs.

**Model:** `claude-sonnet-4-6` (vision capable, required)

**⚠️ Testing mode:** Agent A is mocked during all testing phases.
Use `mock_agent_a.py` (see SKILLS.md Skill 1) instead of calling the API.
Flip `USE_MOCK_VISION = False` only for Agent A isolation testing or
final pre-production validation.

```python
# backend/agents/pipeline.py — the only place this flag lives
USE_MOCK_VISION = True   # True = testing, False = production
```

**Trigger:** User completes the upload step in onboarding (Screen 4).
In testing, this trigger fires immediately with mock data — no file needed.

**Input (production):**
```python
{
  "image_base64": str,       # base64-encoded PNG/JPG/PDF page
  "media_type": str,         # "image/png" | "image/jpeg" | "application/pdf"
  "user_timezone": str       # e.g. "Asia/Kolkata"
}
```

**Input (testing / mock):**
```python
# No input needed — mock returns MOCK_ANCHOR_TASKS regardless
extract_schedule_from_image()  # call with no args during testing
```

**Output schema (Pydantic, validated before use):**
```python
class ExtractedEvent(BaseModel):
    title       : str
    day         : Literal["Monday","Tuesday","Wednesday",
                          "Thursday","Friday","Saturday","Sunday"]
    start_time  : str          # "HH:MM" 24-hour format
    end_time    : str          # "HH:MM" 24-hour format
    domain      : Literal["Academic","Professional","Fitness","Personal"]
    is_recurring: bool
    confidence  : float = Field(ge=0.0, le=1.0)
```

**Confidence thresholds (production only — mock always returns 0.95):**
```
>= 0.85  →  auto-accepted as anchor, locked in solver
>= 0.60  →  shown to user for confirmation before locking
<  0.60  →  flagged, user prompted to enter manually
```

**Rules:**
- Never merge overlapping events — flag them separately
- If end_time < start_time, flag as malformed, do not auto-correct
- Recurring events produce one ExtractedEvent with `is_recurring=True`
  (the frontend handles recurrence expansion)
- Max retry: 3 attempts on validation failure (production only)

**Conversion to AnchorTask:** `backend/agents/agent_a.py::to_anchor_task()`
See TRD §6.4 for the full conversion logic. Mock output goes through
the same `to_anchor_task()` function — no special mock path needed.

---

## AGENT B — GOAL DECOMPOSITION

**Role:** Takes a single raw goal string and decomposes it into a DAG of
schedulable sub-tasks. Runs once per goal — never batched.

**Model:** `claude-sonnet-4-6`

**Trigger:** User submits the goals screen (Screen 2) in onboarding.
One API call per goal. Results are merged after all calls complete.

**Input:**
```python
{
  "goal_text"     : str,     # e.g. "Run a half marathon in 8 weeks"
  "domain"        : str,     # user-selected domain
  "priority"      : float,   # 0.0–1.0, user-set
  "deadline_days" : int | None,
  "constraints_summary": str # plain-text summary of resolved constraints
                              # (from Agent C output + structured constraints)
}
```

**Output schema:**
```python
class SubTaskSchema(BaseModel):
    id                     : str
    title                  : str
    duration_hours         : float = Field(ge=0.25, le=4.0)
    deadline_days_from_now : int   = Field(ge=0)
    priority_within_goal   : float = Field(ge=0.0, le=1.0)
    flexibility            : float = Field(ge=0.0, le=1.0)
    dependencies           : list[str]  # must reference IDs in same response
    cognitive_load_hint    : dict       # {mental, physical, temporal, effort, frustration}

class GoalDecompositionSchema(BaseModel):
    goal_id   : str
    sub_tasks : list[SubTaskSchema]

    def validate_dependency_refs(self):
        ids = {t.id for t in self.sub_tasks}
        for t in self.sub_tasks:
            for dep in t.dependencies:
                if dep not in ids:
                    raise ValueError(
                        f"Task '{t.id}' references unknown dep '{dep}'")
```

**Mandatory post-parse checks (in order):**
1. Pydantic schema validation
2. Dependency reference validation (`validate_dependency_refs()`)
3. Cycle detection (Kahn's algorithm — see TRD §4.4.5)

On any check failure: retry Agent B with the specific failure reason
appended. Max 3 retries. If still failing after 3: flag goal for manual
sub-task entry by user.

**Prompting rules:**
- Use CoT pattern: reasoning call first, then schema call with reasoning
  as context (two-call pattern) — see TRD §4.4.4
- Append negative examples to system prompt (see TRD §4.4.7)
- Each sub-task must be completable in one sitting (max 4 hours)

**Cross-goal dependency pass:**
After all goals are decomposed independently, run a second lightweight
Agent B call to identify cross-goal dependencies:
```python
{
  "prompt": "Given these task lists from separate goals, identify any 
             tasks that logically depend on tasks in other goals.
             Return only dependency edges, not full task lists.",
  "task_summaries": [list of (goal_id, task_id, title) tuples]
}
```
This call uses Haiku, not Sonnet — it's a simple classification task.

---

## AGENT C — NATURAL LANGUAGE CONSTRAINT PARSER

**Role:** Parses free-text constraints entered by the user into structured
NaturalLanguageConstraint objects, resolves them to blocked/penalized slots,
and generates the XAI confirmation string shown in the UI.

**Model:**
- Classification step (type, recurrence): `claude-haiku-4-5` (cheap)
- Full parse + interpretation string: `claude-sonnet-4-6`

**Trigger:**
1. User submits any text in the "Custom Constraints" field (onboarding Screen 3)
2. Chat agent detects `new_constraint` intent from user message

**Input:**
```python
{
  "raw_text"     : str,          # e.g. "1 hour travelling to college each side"
  "anchor_tasks" : list[dict],   # [{id, title, day, start_slot, end_slot}]
                                  # for resolving relative constraints
  "user_profile" : dict          # sleep_start, sleep_end for context
}
```

**Output schema:**
```python
class NLCParseResult(BaseModel):
    nlc_type         : Literal["hard_block","soft_preference",
                               "energy_note","recurring_cost"]
    duration_minutes : int   = Field(ge=0, le=480)
    recurrence       : Literal["daily","weekdays","weekends","once","custom"]
    time_hint        : Literal["morning","afternoon","evening",
                               "morning_and_evening","unspecified"]
    paired_with      : str | None
    confidence       : float = Field(ge=0.0, le=1.0)
    interpretation   : str   # plain English, shown directly to user in UI
```

**Confidence thresholds:**
```
>= 0.85  →  auto-applied, rendered as confirmed pill in UI
>= 0.60  →  rendered as pending confirmation card, user must approve
<  0.60  →  flagged with "Could you rephrase this?" prompt
```

**Slot resolution:** After parse, call `resolve_nlc_slots()` to convert
the NLCParseResult into concrete `resolved_slots: list[int]`.
See TRD §5.4 for the full resolution logic.

**Merge into UserProfile:** Call `apply_nlc_to_profile()` after user confirms.
See TRD §5.5 for merge logic.

**UI confirmation format (XAI):**
```
"🚌  1hr commute · Weekdays · AM + PM  ×"
✓ Interpreted as: Block 1hr before and after college anchors on weekdays
```
The confirmation string comes directly from `NLCParseResult.interpretation`.
Never generate a separate explanation — use the field as-is.

---

## AGENT D — CHAT RE-OPTIMIZATION

**Role:** Handles live user requests to modify the schedule. Parses intent,
routes to the right action, triggers partial or full solver re-run, and
responds in plain language.

**Model routing:**
```
Simple intents (reschedule, block, unblock):  claude-haiku-4-5
Complex intents (reprioritize, conflict):     claude-sonnet-4-6
New constraint detection:                     route to Agent C
```

**Trigger:** Any user message in the Chronos AI chat panel.

**Intent categories:**
```python
INTENT_TYPES = {
    "reschedule_task"    : "Move task X to day/time Y",
    "block_time"         : "Keep period P free",
    "add_task"           : "Add a new task",
    "remove_task"        : "Remove task X",
    "change_priority"    : "Focus more on goal G",
    "soft_preference"    : "Prefer not to work on Z",
    "new_constraint"     : "Route to Agent C",
    "query"              : "No solver action — answer only",
}
```

**Schedule context format (compressed — do not send full ScheduleBlock):**
```python
# Send this to the chat agent:
compressed_schedule = [
    {"id": t.task_id, "day": t.day, "slot": start_slot,
     "load": t.load, "locked": t.task_id.startswith("anchor_"),
     "goal": t.goal_id}
    for t in current_schedule
]
```

**Re-optimization scope:**
```
Tasks affected by intent ≤ 2  →  partial re-run (affected tasks only)
Tasks affected by intent > 2  →  full solver re-run
Goal-level changes             →  always full re-run
```

**Response format rules:**
- Keep responses to 1–3 sentences
- Name the specific blocks that moved, not generic descriptions
- If a conflict arose from the change, name it explicitly
- Never reproduce the full schedule in text — reference blocks by name + day
- Format: "[action taken]. [trade-off if any]."

Example good response:
> "Done — moved Half Marathon run to Friday 7am. Shifted Admin block
> to Thursday 3pm to make room."

Example bad response:
> "I have successfully processed your request to reschedule the Half
> Marathon Training Run session. The system has re-optimized your
> schedule taking into account your energy levels, cognitive load
> requirements, and all existing constraints to find the optimal
> placement on Friday morning."

---

## AGENT EXECUTION ORDER (ONBOARDING)

```
User submits Goals screen
        │
        ├── Agent B × N (one per goal, run in parallel)
        │
User submits Constraints screen
        │
        ├── Agent C × M (one per NLC text, run in parallel)
        │
User submits Upload screen
        │
        ├── Agent A — mock (USE_MOCK_VISION=True)  → instant, $0
        │   Agent A — real (USE_MOCK_VISION=False) → vision API call
        │
All three complete
        │
        ▼
Constraint resolution
  → apply_nlc_to_profile() for all confirmed NLCs
  → to_anchor_task() for all Agent A results (mock or real, same function)
  → merge anchor tasks into task list
        │
        ▼
Feasibility check
  → if overloaded: surface conflict report to user
        │
        ▼
Solver pipeline (4 passes)
        │
        ▼
Screen 6 — Schedule Ready
```

**Parallelism:** Agent B calls for different goals run in parallel.
Same for Agent C calls. Agent A (mock or real) runs in parallel with
both — it only needs to complete before the solver merge step.

**Testing note:** With `USE_MOCK_VISION=True`, Agent A completes
in microseconds. This makes the onboarding flow instant during
development — no waiting on image uploads or API latency.

---

## WORKSPACE ASSIGNMENT

When spawning agents in Antigravity Manager:

| Agent | Workspace | Model | Mode | Testing |
|-------|-----------|-------|------|---------|
| Agent A | `backend/agents/` | Sonnet (prod) / Mock (test) | Agent-Assisted | Use mock |
| Agent B | `backend/agents/` | Sonnet | Agent-Assisted | Real API |
| Agent C | `backend/agents/` | Sonnet/Haiku | Agent-Assisted | Real API |
| Agent D | `backend/agents/` | Haiku/Sonnet | Agent-Driven | Real API |
| Frontend | `frontend/` | Sonnet | Review-Driven | — |
| Solver | `backend/solver/` | Sonnet | Review-Driven | — |

Use **Review-Driven** for solver and frontend work — these files require
human sign-off before changes are applied. The solver algorithm is
mathematically precise and a wrong edit produces wrong schedules silently.

---

## BROWSER AGENT RULES

Antigravity's browser sub-agent may be used for:
- Visual verification of UI against design mockups in `design/`
- End-to-end onboarding flow testing
- Verifying chat panel renders correctly at different schedule states

**Browser Allowlist** (add to `~/.gemini/antigravity/browserAllowlist.txt`):
```
localhost:3000
localhost:8000
```

Never add external domains to the allowlist during development.

---

## PERSISTENT BRAIN DIRECTORY

Antigravity stores persistent context in `.gemini/antigravity/brain/`.
The following files should live there and be kept updated:

```
.gemini/antigravity/brain/
├── solver_decisions.md      # log of past solver tuning decisions + rationale
├── agent_failures.md        # log of agent hallucinations caught + what triggered them
├── cost_log.md              # weekly AI cost per user estimates, updated as we build
└── design_decisions.md      # UI decisions that deviate from mockups + why
```

Update `agent_failures.md` every time a hallucination is caught and corrected.
This file feeds back into Agent B and C system prompts over time.

---

## SECURITY

**Terminal Policy:** Auto (safe commands run freely, destructive ops need approval)

**Never allow agents to:**
- Read or write `.env` files
- Run database migrations without explicit user confirmation
- Make API calls to external services not in this list:
  `api.anthropic.com`, `api.openai.com`, `localhost:8000`
- Access files outside the project root

**API keys** are loaded from environment only — never hardcoded,
never logged, never sent in agent prompts.

---

*Last updated: v3.1 — Mock Agent A toggle added*
*Sync with: GEMINI.md, SKILLS.md, chronos_trd_v3.md*