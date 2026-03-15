# SKILLS.md — Chronos Agent Toolbox
> Anthropic API · claude-sonnet-4-6 + claude-haiku-4-5
> Testing budget: $1.00 (~45 full end-to-end runs with mock Agent A)

> Place this file in the project root alongside GEMINI.md and AGENTS.md.
> Antigravity reads this to know what capabilities are available before
> deciding how to approach any task. Read this before every agent task.

---

## ⚠️ BUDGET POLICY — READ FIRST EVERY SESSION

**Testing budget: $1.00 of your $5.00 total**
Target: stay under $1.00 for all testing. Reserve $4.00 for production.

**Testing mode: Agent A is MOCKED during testing.**
Agent A (vision) is the most expensive single call at ~$0.018/run.
During testing it is replaced by `mock_agent_a.py` which returns
hardcoded anchor tasks instantly at zero cost.
Flip `USE_MOCK_VISION = False` only when testing Agent A in isolation
or doing final pre-production validation.

**Cost per run:**
```
WITH mock Agent A  (testing)    →  ~$0.022/run  →  ~45 runs per $1.00
WITHOUT mock Agent A (vision)   →  ~$0.040/run  →  ~25 runs per $1.00
```

**Approximate costs per 1K tokens:**
```
claude-haiku-4-5   input  : ~$0.00025
claude-haiku-4-5   output : ~$0.00125
claude-sonnet-4-6  input  : ~$0.00300
claude-sonnet-4-6  output : ~$0.01500
```

**Model routing (strict):**
```
claude-sonnet-4-6  →  Agent A (vision — production only, never during testing)
                       Agent B (full goal decomposition, schema pass)
                       Agent C (full NLC parse + interpretation string)
                       Agent D (complex intents: reprioritize, multi-conflict)
                       Weekly re-optimization

claude-haiku-4-5   →  Agent B (CoT reasoning pass only)
                       Agent C (NLC type classification pre-pass)
                       Agent D (simple intents: reschedule, block, query)
                       Cross-goal dependency pass
                       All retry attempts after first failure
                       Intent routing / classification

MOCK (no API)      →  Agent A during all testing phases
```

**Never use Sonnet for:**
- Intent classification
- Single-field or enum outputs
- Retry attempts (always drop to Haiku after first failure)
- Any task where the output is less than 100 tokens
- Agent A during testing (use mock instead)

---

## SKILL INDEX

| # | Skill | Model | Est. Cost/Call |
|---|-------|-------|----------------|
| 1 | Mock Agent A (testing) | No API | $0.000 |
| 2 | Vision Schedule Parser (production) | Sonnet | ~$0.018 |
| 3 | Structured Output (Tool-use) | Sonnet / Haiku | ~$0.002–0.006 |
| 4 | Pydantic Validation + Retry | Haiku on retries | ~$0.001 |
| 5 | Kahn Cycle Detector | No API — pure Python | $0.000 |
| 6 | Slot Arithmetic | No API — pure Python | $0.000 |
| 7 | NLC Slot Resolver | No API — pure Python | $0.000 |
| 8 | Compressed Schedule Serializer | No API — pure Python | $0.000 |
| 9 | Partial Re-optimizer | No API — solver only | $0.000 |
| 10 | XAI Trace Builder | No API — derived from W(i,s) | $0.000 |
| 11 | Cost Guard | No API — static check | $0.000 |
| 12 | Design Token Enforcer | No API — static check | $0.000 |
| 13 | React Component Pattern | No API — template | $0.000 |

**Skills 1, 5–13 cost nothing.** Use them aggressively.
Only Skills 3–4 touch the API during testing (Skill 2 is production-only).
Build and test all logic with mocked responses locally first.
Only call the real API when local logic is confirmed working.

---

## SKILL 1 — MOCK AGENT A (TESTING — FREE)

**Purpose:** Drop-in replacement for Agent A during all testing phases.
Returns hardcoded realistic anchor tasks instantly at zero API cost.
Structurally identical output to the real Agent A — the rest of the
pipeline cannot tell the difference.

**File location:** `backend/agents/mock_agent_a.py`

```python
# backend/agents/mock_agent_a.py

MOCK_ANCHOR_TASKS = [
    {
        "title"       : "College",
        "day"         : "Monday",
        "start_time"  : "09:00",
        "end_time"    : "13:00",
        "domain"      : "Academic",
        "is_recurring": True,
        "confidence"  : 0.95
    },
    {
        "title"       : "College",
        "day"         : "Wednesday",
        "start_time"  : "09:00",
        "end_time"    : "13:00",
        "domain"      : "Academic",
        "is_recurring": True,
        "confidence"  : 0.95
    },
    {
        "title"       : "College",
        "day"         : "Friday",
        "start_time"  : "09:00",
        "end_time"    : "12:00",
        "domain"      : "Academic",
        "is_recurring": True,
        "confidence"  : 0.95
    },
    {
        "title"       : "Gym",
        "day"         : "Tuesday",
        "start_time"  : "07:00",
        "end_time"    : "08:00",
        "domain"      : "Fitness",
        "is_recurring": True,
        "confidence"  : 0.92
    },
    {
        "title"       : "Gym",
        "day"         : "Thursday",
        "start_time"  : "07:00",
        "end_time"    : "08:00",
        "domain"      : "Fitness",
        "is_recurring": True,
        "confidence"  : 0.92
    },
]

# Edge case variants — uncomment to stress-test different scenarios
# MOCK_ANCHOR_TASKS = MOCK_LIGHT_WEEK       # mostly free slots
# MOCK_ANCHOR_TASKS = MOCK_PACKED_WEEK      # solver stress test
# MOCK_ANCHOR_TASKS = MOCK_WEEKEND_ANCHORS  # weekend-heavy schedule
# MOCK_ANCHOR_TASKS = MOCK_OVERLAPPING      # tests conflict detection

def extract_schedule_from_image(image_path: str = None, **kwargs) -> list[dict]:
    """Mock replacement — returns hardcoded anchors, no API call."""
    return MOCK_ANCHOR_TASKS
```

**Toggle in pipeline (one line only):**
```python
# backend/agents/pipeline.py

USE_MOCK_VISION = True   # ← True during testing, False for production

if USE_MOCK_VISION:
    from backend.agents.mock_agent_a import extract_schedule_from_image
else:
    from backend.agents.agent_a import extract_schedule_from_image
```

**When to flip `USE_MOCK_VISION = False`:**
- Testing Agent A in isolation (image parsing accuracy)
- Final pre-production end-to-end validation only
- Never during general feature development or solver testing

---

## SKILL 2 — VISION SCHEDULE PARSER (PRODUCTION ONLY)

**Purpose:** Extract structured anchor events from an uploaded schedule image.
**Model:** `claude-sonnet-4-6` — required for vision, no substitute.
**Est. cost per call:** ~$0.015–0.020 depending on image size.
**⚠️ Do not call during testing — use Skill 1 (mock) instead.**

**Cost control before calling:**
- Resize image to max 1024px on longer side (frontend handles this)
- Convert to JPEG at 85% quality before base64 encoding
- These two steps cut token cost by ~40%

**How to invoke:**
```python
import anthropic
import base64

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from env

def extract_schedule_from_image(image_path: str,
                                 media_type: str = "image/jpeg") -> list[dict]:
    with open(image_path, "rb") as f:
        image_data = base64.standard_b64encode(f.read()).decode("utf-8")

    response = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1024,
        tools=[AGENT_A_TOOL_SCHEMA],
        tool_choice={"type": "tool", "name": "extract_events"},
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type"      : "base64",
                            "media_type": media_type,
                            "data"      : image_data,
                        }
                    },
                    {
                        "type": "text",
                        "text": AGENT_A_SYSTEM_PROMPT
                    }
                ]
            }
        ]
    )
    tool_block = next(b for b in response.content if b.type == "tool_use")
    return tool_block.input.get("events", [])
```

**Confidence thresholding (local — no extra API call):**
```python
def apply_confidence_threshold(events: list[dict]) -> dict:
    accepted, confirm, rejected = [], [], []
    for e in events:
        c = e.get("confidence", 0.0)
        if c >= 0.85:   accepted.append(e)
        elif c >= 0.60: confirm.append(e)
        else:           rejected.append(e)
    return {"accepted": accepted, "confirm": confirm, "rejected": rejected}
```

---

## SKILL 3 — STRUCTURED OUTPUT (TOOL-USE MODE)

**Purpose:** Call the Anthropic API and get guaranteed structured output.
Always use tool-use mode — never free-text JSON prompting.
Tool-use gives you named, typed fields and built-in coercion.
Free-text JSON gives you an unvalidated string you have to parse yourself.

**Standard tool-use pattern:**
```python
import anthropic

client = anthropic.Anthropic()

# Define your tool schema (maps 1:1 to your Pydantic model)
EXAMPLE_TOOL_SCHEMA = {
    "name": "your_tool_name",
    "description": "Brief description of what this extracts.",
    "input_schema": {
        "type": "object",
        "properties": {
            "field_one": {"type": "string"},
            "field_two": {"type": "number", "minimum": 0, "maximum": 1},
            "field_three": {
                "type": "string",
                "enum": ["option_a", "option_b", "option_c"]
            }
        },
        "required": ["field_one", "field_two", "field_three"]
    }
}

def structured_call(system_prompt: str,
                    user_message: str,
                    tool_schema: dict,
                    model: str = "claude-sonnet-4-6",
                    max_tokens: int = 1024) -> dict:
    response = client.messages.create(
        model=model,
        max_tokens=max_tokens,
        tools=[tool_schema],
        tool_choice={"type": "tool", "name": tool_schema["name"]},
        messages=[
            {"role": "user", "content": f"{system_prompt}\n\n{user_message}"}
        ]
    )
    tool_block = next(
        b for b in response.content if b.type == "tool_use"
    )
    return tool_block.input  # dict — pass to Pydantic next (see SKILL 3)
```

**Two-call CoT pattern (Agent B only):**
```python
# Call 1: reasoning pass — use Haiku, cheap
reasoning_resp = client.messages.create(
    model="claude-haiku-4-5",
    max_tokens=400,
    messages=[
        {
            "role": "user",
            "content": (
                "Think step by step about how to decompose this goal "
                "into concrete, schedulable sub-tasks. "
                "Consider dependencies, realistic durations, and cognitive load. "
                "Output plain text reasoning only — no JSON yet.\n\n"
                f"Goal: {goal_text}"
            )
        }
    ]
)
cot = reasoning_resp.content[0].text

# Call 2: schema pass — use Sonnet, informed by CoT
result = structured_call(
    system_prompt=AGENT_B_SYSTEM_PROMPT,
    user_message=f"Reasoning:\n{cot}\n\nNow output the schema for goal: {goal_text}",
    tool_schema=AGENT_B_TOOL_SCHEMA,
    model="claude-sonnet-4-6",
    max_tokens=1024
)
```

**Agent B tool schema:**
```python
AGENT_B_TOOL_SCHEMA = {
    "name": "decompose_goal",
    "description": "Decompose a user goal into a DAG of schedulable sub-tasks.",
    "input_schema": {
        "type": "object",
        "properties": {
            "goal_id": {"type": "string"},
            "sub_tasks": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "id":                     {"type": "string"},
                        "title":                  {"type": "string"},
                        "duration_hours":         {"type": "number",
                                                   "minimum": 0.25,
                                                   "maximum": 4.0},
                        "deadline_days_from_now": {"type": "integer",
                                                   "minimum": 0},
                        "priority_within_goal":   {"type": "number",
                                                   "minimum": 0.0,
                                                   "maximum": 1.0},
                        "flexibility":            {"type": "number",
                                                   "minimum": 0.0,
                                                   "maximum": 1.0},
                        "dependencies":           {"type": "array",
                                                   "items": {"type": "string"}},
                        "cognitive_load_hint": {
                            "type": "object",
                            "properties": {
                                "mental":      {"type": "number"},
                                "physical":    {"type": "number"},
                                "temporal":    {"type": "number"},
                                "effort":      {"type": "number"},
                                "frustration": {"type": "number"}
                            },
                            "required": ["mental","physical","temporal",
                                         "effort","frustration"]
                        }
                    },
                    "required": ["id","title","duration_hours",
                                 "deadline_days_from_now","priority_within_goal",
                                 "flexibility","dependencies","cognitive_load_hint"]
                }
            }
        },
        "required": ["goal_id", "sub_tasks"]
    }
}
```

**Agent C tool schema:**
```python
AGENT_C_TOOL_SCHEMA = {
    "name": "parse_constraint",
    "description": "Parse a natural language scheduling constraint.",
    "input_schema": {
        "type": "object",
        "properties": {
            "nlc_type": {
                "type": "string",
                "enum": ["hard_block","soft_preference",
                         "energy_note","recurring_cost"]
            },
            "duration_minutes": {"type": "integer", "minimum": 0, "maximum": 480},
            "recurrence": {
                "type": "string",
                "enum": ["daily","weekdays","weekends","once","custom"]
            },
            "time_hint": {
                "type": "string",
                "enum": ["morning","afternoon","evening",
                         "morning_and_evening","unspecified"]
            },
            "paired_with":   {"type": ["string", "null"]},
            "confidence":    {"type": "number", "minimum": 0.0, "maximum": 1.0},
            "interpretation":{"type": "string"}
        },
        "required": ["nlc_type","duration_minutes","recurrence",
                     "time_hint","confidence","interpretation"]
    }
}
```

---

## SKILL 4 — PYDANTIC VALIDATION + RETRY

**Purpose:** Validate every agent response against its Pydantic schema.
Retry with the error message appended if validation fails.
Drop to Haiku on retry — never retry with Sonnet.

```python
from pydantic import ValidationError, BaseModel

def validated_agent_call(
    call_fn,
    schema_class: type[BaseModel],
    input_data: dict,
    tool_schema: dict,
    max_retries: int = 3
) -> BaseModel:
    error_context = ""

    for attempt in range(max_retries):
        use_haiku = attempt > 0   # drop to Haiku after first failure
        model     = "claude-haiku-4-5" if use_haiku else "claude-sonnet-4-6"

        raw = call_fn(
            **input_data,
            model=model,
            tool_schema=tool_schema,
            extra_context=error_context
        )
        try:
            return schema_class(**raw)
        except ValidationError as e:
            error_context = (
                f"\n\nPrevious attempt failed Pydantic validation:\n{str(e)}"
                f"\nFix only the failing fields. Do not change passing fields."
            )

    # All retries exhausted
    raise RuntimeError(
        f"Agent failed validation after {max_retries} attempts. "
        "Log raw response to .gemini/antigravity/brain/agent_failures.md"
    )
```

**On persistent failure:**
Do not keep retrying. Surface a user-facing error and log the raw
response and validation error to `agent_failures.md`.
Three failed attempts means the prompt or schema needs fixing,
not more retries — more retries just burns budget.

---

## SKILL 5 — KAHN CYCLE DETECTOR (FREE — PURE PYTHON)

**Purpose:** Detect dependency cycles in Agent B's DAG output before
anything reaches the solver. A cycle = hallucinated dependency.
Reject and retry with the offending node IDs named explicitly.

```python
from collections import deque

def has_cycle(sub_tasks: list[dict]) -> tuple[bool, list[str]]:
    """
    Returns (has_cycle, cycle_node_ids).
    Kahn's algorithm — O(V + E).
    """
    ids    = {t["id"] for t in sub_tasks}
    in_deg = {t["id"]: 0 for t in sub_tasks}
    adj    = {t["id"]: [] for t in sub_tasks}

    for t in sub_tasks:
        for dep in t.get("dependencies", []):
            if dep in ids:
                adj[dep].append(t["id"])
                in_deg[t["id"]] += 1

    queue   = deque(n for n in in_deg if in_deg[n] == 0)
    visited = 0

    while queue:
        node = queue.popleft()
        visited += 1
        for neighbor in adj[node]:
            in_deg[neighbor] -= 1
            if in_deg[neighbor] == 0:
                queue.append(neighbor)

    if visited != len(sub_tasks):
        cycle_nodes = [n for n in in_deg if in_deg[n] > 0]
        return True, cycle_nodes
    return False, []


# Always run immediately after Agent B returns:
cycle, nodes = has_cycle(result.sub_tasks)
if cycle:
    raise ValueError(
        f"Cycle detected in DAG involving: {nodes}. "
        "Re-prompting Agent B with these task IDs flagged."
    )
```

---

## SKILL 6 — SLOT ARITHMETIC (FREE — PURE PYTHON)

**Purpose:** Convert between human-readable times and slot indices.
The solver works in 15-minute slots (96/day, 672/week).
Always use these — never compute slot indices manually elsewhere.

```python
SLOTS_PER_DAY = 96
SLOT_MINUTES  = 15
WEEK_SLOTS    = 672
DAYS = ["Monday","Tuesday","Wednesday",
        "Thursday","Friday","Saturday","Sunday"]

def time_to_slot(hour: int, minute: int = 0) -> int:
    """HH:MM → slot index within a day (0–95)."""
    return (hour * 60 + minute) // SLOT_MINUTES

def slot_to_time(slot: int) -> str:
    """Day slot index → 'HH:MM'."""
    h, m = divmod(slot * SLOT_MINUTES, 60)
    return f"{h:02d}:{m:02d}"

def abs_slot(day: str, hour: int, minute: int = 0) -> int:
    """Day name + time → absolute week slot (0–671)."""
    return DAYS.index(day) * SLOTS_PER_DAY + time_to_slot(hour, minute)

def abs_slot_to_day_time(slot: int) -> tuple[str, str]:
    """Absolute slot → (day_name, 'HH:MM')."""
    return DAYS[slot // SLOTS_PER_DAY], slot_to_time(slot % SLOTS_PER_DAY)

def duration_to_slots(hours: float) -> int:
    """Hours (float) → slot count. Minimum 1."""
    return max(1, round(hours * 4))
```

---

## SKILL 7 — NLC SLOT RESOLVER (FREE — PURE PYTHON)

**Purpose:** Convert a parsed NaturalLanguageConstraint into concrete
blocked slot indices. Full logic from TRD v3 §5.4.
No API call — pure resolution from the parse result.

```python
TIME_HINT_RANGES = {
    "morning"    : (time_to_slot(6),  time_to_slot(12)),
    "afternoon"  : (time_to_slot(12), time_to_slot(17)),
    "evening"    : (time_to_slot(17), time_to_slot(23)),
    "unspecified": (0, SLOTS_PER_DAY),
}

RECURRENCE_DAYS = {
    "daily"    : list(range(7)),
    "weekdays" : [0, 1, 2, 3, 4],
    "weekends" : [5, 6],
    "once"     : [0],   # defaults to Monday, user confirms
}

def resolve_nlc_slots(nlc: dict, anchor_tasks: list[dict]) -> list[int]:
    slots = []
    dur   = nlc["duration_minutes"] // SLOT_MINUTES

    if nlc["nlc_type"] == "recurring_cost" and nlc.get("paired_with"):
        anchors = [t for t in anchor_tasks
                   if nlc["paired_with"].lower() in t["title"].lower()]
        for anchor in anchors:
            hint = nlc["time_hint"]
            if "morning" in hint or "morning_and_evening" in hint:
                start = max(0, anchor["assigned_start"] - dur)
                slots.extend(range(start, anchor["assigned_start"]))
            if "evening" in hint or "morning_and_evening" in hint:
                end = min(WEEK_SLOTS, anchor["assigned_end"] + dur)
                slots.extend(range(anchor["assigned_end"], end))
    else:
        hint  = nlc["time_hint"]
        hints = ["morning", "evening"] if hint == "morning_and_evening" else [hint]
        days  = RECURRENCE_DAYS.get(nlc["recurrence"], list(range(7)))
        for h in hints:
            s, _ = TIME_HINT_RANGES.get(h, (0, SLOTS_PER_DAY))
            for day in days:
                base = day * SLOTS_PER_DAY
                slots.extend(range(base + s, base + s + dur))

    return sorted(set(slots))
```

---

## SKILL 8 — COMPRESSED SCHEDULE SERIALIZER (FREE — PURE PYTHON)

**Purpose:** Compress the full schedule before sending to Agent D (chat).
Full ScheduleBlock objects sent as context are expensive.
This format cuts token count by ~65%.

```python
def compress_schedule(blocks: list[dict]) -> list[dict]:
    return [
        {
            "id"    : b["task_id"],
            "title" : b["title"][:30],        # truncate long titles
            "day"   : b["day"][:3],            # "Mon", "Tue" etc.
            "start" : b["start"],
            "end"   : b["end"],
            "load"  : b["load"][0].upper(),    # "H", "M", "L"
            "goal"  : b["goal_id"],
            "locked": b.get("is_anchor", False)
        }
        for b in blocks
    ]

# Always pass compress_schedule(schedule) to Agent D.
# Never pass raw ScheduleBlock objects.
```

---

## SKILL 9 — PARTIAL RE-OPTIMIZER (FREE — SOLVER ONLY)

**Purpose:** Re-solve only 1–2 affected tasks after a chat intent.
Keeps unaffected blocks stable. No API call — solver only.

```python
def partial_reoptimize(affected_task_ids: list[str],
                        all_tasks: list[dict],
                        profile: dict,
                        current_assignment: dict) -> dict:
    if len(affected_task_ids) > 2:
        raise ValueError("Use full solver for > 2 affected tasks.")

    # Pin all unaffected tasks as temporary anchors
    blocked = set(profile["all_blocked_slots"])
    for tid, slot in current_assignment.items():
        if tid not in affected_task_ids:
            task = next(t for t in all_tasks if t["id"] == tid)
            blocked.update(range(slot, slot + task["duration_slots"]))

    temp_profile   = {**profile, "blocked_slots": list(blocked)}
    affected_tasks = [t for t in all_tasks if t["id"] in affected_task_ids]

    return run_solver(affected_tasks, temp_profile)
```

---

## SKILL 10 — XAI TRACE BUILDER (FREE — DERIVED FROM W(i,s))

**Purpose:** Build the plain-English reasoning string for each ScheduleBlock.
Derived from W(i,s) components — never a separate LLM call.
See TRD v3 §12 for the full weight function definition.

```python
def build_reasoning_trace(task: dict, slot: int, profile: dict) -> str:
    energy  = profile["energy_matrix"][slot % SLOTS_PER_DAY]
    urgency = task.get("urgency", 0.5)
    parts   = []

    # Energy component — β = 0.35, highest weight
    if energy >= 0.75:
        parts.append(
            f"Peak energy ({int(energy*100)}%) — "
            f"ideal for {task['load']}-demand work"
        )
    elif energy >= 0.50:
        parts.append(f"Moderate energy ({int(energy*100)}%)")
    else:
        parts.append("Low-energy slot — matched to light task")

    # Urgency component — α = 0.30
    if urgency >= 0.75:
        parts.append("deadline approaching")
    elif urgency >= 0.40:
        parts.append("on track for deadline")

    # NLC avoidance note
    if task.get("nlc_avoided_slots"):
        parts.append("avoids your commute window")

    return " · ".join(parts)

# Example output:
# "Peak energy (85%) — ideal for high-demand work · deadline approaching"
```

---

## SKILL 11 — COST GUARD (FREE — STATIC CHECK)

**Purpose:** Enforce model routing before every API call.
Run this check before writing any `client.messages.create()`.

```python
HAIKU_TASKS = [
    "intent classification",
    "confidence check",
    "nlc type classification",
    "cross-goal dependency",
    "retry attempt",
    "simple reschedule",
    "block time",
    "query only",
    "yes/no decision",
    "cot reasoning pass",
]

SONNET_TASKS = [
    "goal decomposition",
    "full nlc parse",
    "vision",
    "image",
    "complex conflict",
    "reprioritize",
    "weekly re-optimization",
    "schema output pass",
]

def get_model(task_description: str) -> str:
    desc = task_description.lower()
    if any(k in desc for k in SONNET_TASKS):
        return "claude-sonnet-4-6"
    # Default is Haiku — when uncertain, be cheap
    return "claude-haiku-4-5"
```

**Hard rule:** Default is always `claude-haiku-4-5`.
Only escalate to Sonnet when the task explicitly requires it.
If you are unsure, use Haiku and check the output quality first.

---

## SKILL 12 — DESIGN TOKEN ENFORCER (FREE — STATIC CHECK)

**Purpose:** Before writing any React component, verify every color
and radius against the locked design system from `design/`.
These values come directly from the approved mockups — do not invent new ones.

```css
/* frontend/styles/tokens.css — canonical, do not modify */

:root {
  /* Backgrounds */
  --bg-base:       #0d0d14;
  --bg-surface:    #1a1a24;
  --bg-border:     #2a2a38;

  /* Accents */
  --accent:        #7C6AFF;
  --accent-dim:    rgba(124, 106, 255, 0.15);
  --success:       #6AFFB8;
  --warning:       #FFB347;
  --danger:        #FF6A6A;

  /* Goal colors — strict, never change */
  --goal-fitness:  #B8F0C8;
  --goal-pro:      #D4B8F0;
  --goal-academic: #B8D4F0;

  /* Cognitive load pills */
  --load-high:     #FF6A6A;
  --load-med:      #FFB347;
  --load-low:      #6AFFB8;

  /* Text */
  --text-primary:  #FFFFFF;
  --text-muted:    #6B7280;
  --text-dim:      #4B5563;

  /* Border radii */
  --radius-card:   8px;
  --radius-pill:   6px;
  --radius-input:  4px;
}
```

**Checklist before any component:**
- [ ] No white or light backgrounds — ever
- [ ] Goal color uses correct `--goal-*` variable
- [ ] No hardcoded hex values in JSX — CSS variables only
- [ ] Tailwind used for spacing/layout only, never for color
- [ ] No light mode styles, not even as a fallback

---

## SKILL 13 — REACT COMPONENT PATTERN (FREE — TEMPLATE)

**Purpose:** Standard structure for every Chronos React component.
Keeps the codebase consistent and prevents design drift.

```jsx
import { useState } from "react"

export default function ComponentName({
  prop1 = defaultValue,
  prop2 = defaultValue,
}) {
  // 1. State
  const [state, setState] = useState(null)

  // 2. Derived values — no useEffect for synchronous derivations
  const derived = computeFrom(state)

  // 3. Handlers — always named handle*
  const handleAction = () => setState(newValue)

  // 4. Render — CSS variables only, never hardcoded colors
  return (
    <div style={{
      background   : "var(--bg-surface)",
      border       : "1px solid var(--bg-border)",
      borderRadius : "var(--radius-card)",
      padding      : "16px",
    }}>
      {/* content */}
    </div>
  )
}
```

**Rules:**
- One default export per file, no named exports
- No `useEffect` for data that can be derived synchronously
- No Tailwind color classes (`blue-500` etc.) — layout utilities only
- Every color value must come from a CSS variable

---

## APPENDIX — BUDGET TRACKER

Update this manually as you make real API calls during testing.

**Testing phase (USE_MOCK_VISION = True):**

| Task | Model | Est. Tokens | Est. Cost |
|------|-------|-------------|-----------|
| Agent A — mock | None | 0 | $0.000 |
| Agent B CoT pass × 3 goals | Haiku | ~1200 each | ~$0.001 |
| Agent B schema pass × 3 goals | Sonnet | ~1500 each | ~$0.012 |
| Agent C × 2 NLC constraints | Sonnet | ~800 each | ~$0.006 |
| Agent D chat × 10 test messages | Haiku | ~600 each | ~$0.002 |
| Validation retries buffer | Haiku | ~500 each | ~$0.001 |
| **One full test run (mock vision)** | | | **~$0.022** |
| **Runs available in $1.00 budget** | | | **~45 runs** |

**Production validation phase (USE_MOCK_VISION = False):**

| Task | Model | Est. Tokens | Est. Cost |
|------|-------|-------------|-----------|
| Agent A — real vision | Sonnet | ~1500 | ~$0.018 |
| Everything else (same as above) | | | ~$0.022 |
| **One full run with real vision** | | | **~$0.040** |
| **Runs available in remaining budget** | | | **varies** |

**Recommended sequence:**
1. All feature development → mock vision (~45 runs, $1.00)
2. Agent A isolation testing → flip flag, run 5–10 image-only tests (~$0.15)
3. Final pre-production E2E → real vision, 3–5 full runs (~$0.20)
4. Total testing spend → ~$1.35, well within the $5.00 total

---

*Last updated: v3.0 — Mock Agent A added, USE_MOCK_VISION toggle*
*Sync with: GEMINI.md, AGENTS.md, chronos_trd_v3.md*