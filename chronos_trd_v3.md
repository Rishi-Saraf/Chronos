# CHRONOS — TECHNICAL REFERENCE DOCUMENT
**Version 3.0** | Scheduling Engine + Multi-Agent Architecture + Natural Language Constraints

---

## TABLE OF CONTENTS

1. [System Overview](#1-system-overview)
2. [Agent Architecture](#2-agent-architecture)
3. [Data Models](#3-data-models)
4. [Goal Decomposition Pipeline](#4-goal-decomposition-pipeline)
   - 4.4 [Hallucination Mitigation](#44-hallucination-mitigation)
5. [Natural Language Constraint Parser](#5-natural-language-constraint-parser)
6. [Schedule Extraction Agent](#6-schedule-extraction-agent)
7. [Cognitive Load Scoring (NASA-TLX)](#7-cognitive-load-scoring-nasa-tlx)
8. [Energy Model (Two-Process Circadian)](#8-energy-model-two-process-circadian)
9. [CSP Formulation](#9-csp-formulation)
10. [Solver Pipeline](#10-solver-pipeline)
11. [Optimization Algorithms](#11-optimization-algorithms)
12. [XAI Reasoning Traces](#12-xai-reasoning-traces)
13. [Chat Re-optimization Interface](#13-chat-re-optimization-interface)
14. [Full Reference Code](#14-full-reference-code)
15. [Evolutionary Scheduling Roadmap (Post-v3)](#15-evolutionary-scheduling-roadmap-post-v3)
16. [Mailwell.me Integration](#16-mailwellme-integration)

---

## 1. SYSTEM OVERVIEW

Chronos is an AI-powered life scheduler that converts high-level user goals into a conflict-free, energy-aware weekly schedule. The core pipeline has four phases:

```
ONBOARDING
  User inputs goals + constraints (structured + free text) + existing schedule image
          │
          ▼
AGENT LAYER
  [Agent A] Image → structured existing schedule
  [Agent B] Goals → sub-tasks with dependencies, durations, priorities
  [Agent C] Free-text constraints → NaturalLanguageConstraint objects
          │
          ▼
CONSTRAINT RESOLUTION
  NLC Parser → slot-level blocked ranges → merged into UserProfile
          │
          ▼
SOLVER LAYER
  CSP formulation → AC-3 pruning → DP scheduling → Min-Conflicts repair
          │
          ▼
OUTPUT + CHAT
  Weekly schedule with XAI traces
  Chat interface for live re-optimization
```

**Design principles:**
- Goals are first-class citizens. Every task in the system traces back to a goal.
- Existing schedule anchors are immutable — the solver works around them, never through them.
- The solver is deterministic given the same inputs; randomness is only used in the Min-Conflicts repair pass.
- Every scheduling decision is explainable via a grounded reasoning trace derived from the same weights used in optimization (not post-hoc LLM rationalization).
- Constraints can be expressed in any form — structured pickers or plain English. Both resolve to the same slot-level representation before the solver runs.

---

## 2. AGENT ARCHITECTURE

The system uses three specialized LLM agents before the solver runs, and one conversational agent after.

### 2.1 Agent A — Schedule Extraction Agent

**Input:** Image of existing schedule (screenshot, photo, handwritten planner)  
**Output:** List of `AnchorTask` objects with fixed time slots  
**Trigger:** Onboarding step 4 (image upload)

Responsibilities:
- OCR and parse the uploaded schedule image
- Identify recurring vs one-off events
- Classify each event by domain (Academic, Professional, Fitness, Personal)
- Flag low-confidence extractions for user confirmation
- Output structured data conforming to the `AnchorTask` schema

See §6 for full details.

### 2.2 Agent B — Goal Decomposition Agent

**Input:** Raw goal strings + resolved constraint set  
**Output:** DAG of `Task` objects with dependencies, durations, TLX estimates, and deadlines  
**Trigger:** Onboarding steps 1–2 (goals + constraints)

Responsibilities:
- Parse each goal into a tree of concrete sub-tasks
- Estimate duration, cognitive load, and deadline per sub-task
- Encode inter-task dependencies as a DAG (no cycles)
- Respect resolved constraints from both structured inputs and NLC parser output
- Merge the task DAG with the anchor tasks from Agent A before passing to the solver

See §4 for full details.

### 2.3 Agent C — Natural Language Constraint Parser

**Input:** Free-text constraint strings entered by the user  
**Output:** List of `NaturalLanguageConstraint` objects → resolved to blocked slots in `UserProfile`  
**Trigger:** Onboarding step 3 (constraints screen, free-text field) + chat interface

Responsibilities:
- Parse intent from free-text (hard block, soft preference, energy note, recurring cost)
- Resolve to concrete slot ranges in the weekly grid
- Handle relative constraints ("before college", "after dinner") by anchoring to known events
- Flag low-confidence interpretations for user confirmation
- Surface XAI confirmation: show user exactly what was understood before applying

See §5 for full details.

### 2.4 Chat Agent — Live Re-optimization Agent

**Input:** Natural language instruction + current schedule state  
**Output:** Updated constraint set → re-runs solver → returns new schedule  
**Trigger:** Any user message in the chat interface

Responsibilities:
- Parse intent (reschedule, add task, remove task, change constraint, swap day)
- Translate intent into constraint mutations — routes through Agent C for constraint changes
- Trigger a partial or full solver re-run
- Explain what changed and why in plain language

See §13 for full details.

---

## 3. DATA MODELS

### 3.1 Core Enumerations

```python
class Domain(str, Enum):
    ACADEMIC     = "Academic"
    PROFESSIONAL = "Professional"
    FITNESS      = "Fitness"
    PERSONAL     = "Personal"

class CognitiveLoad(str, Enum):
    HIGH   = "high"    # TLX >= 0.60
    MEDIUM = "medium"  # TLX >= 0.35
    LOW    = "low"     # TLX <  0.35
```

### 3.2 Goal

Top-level user input. Each goal decomposes into one or more sub-tasks.

```python
@dataclass
class Goal:
    id          : str
    raw_text    : str           # e.g. "Run a half marathon in 8 weeks"
    domain      : Domain
    deadline    : date | None   # absolute deadline, if stated
    priority    : float         # 0.0–1.0, user-specified or inferred
    sub_tasks   : list[Task]    # populated by Agent B
```

### 3.3 Task

The atomic unit of scheduling. Every task belongs to exactly one goal.

```python
@dataclass
class Task:
    id             : str
    title          : str
    goal_id        : str            # back-reference to parent goal
    goal_domain    : Domain
    tlx            : NASATLXScore
    duration_slots : int            # in 15-min slots
    deadline_slot  : int            # absolute slot within the week
    priority       : float          # inherited + adjusted from goal
    flexibility    : float = 0.8    # 0 = rigid, 1 = fully flexible
    dependencies   : list[str] = field(default_factory=list)  # task IDs
    is_anchor      : bool = False   # True = from existing schedule, immutable
    assigned_start : int | None = None

    @property
    def assigned_end(self) -> int | None:
        if self.assigned_start is None: return None
        return self.assigned_start + self.duration_slots
```

### 3.4 UserProfile

Captures personal rhythms and hard constraints. Now includes both structured and natural-language-derived constraint sets.

```python
@dataclass
class UserProfile:
    sleep_start              : int              # slot index within a day (e.g. 92 = 11pm)
    sleep_end                : int              # slot index (e.g. 28 = 7am)
    peak_slots               : list[int]        # manually-specified focus windows
    blocked_slots            : list[int] = field(default_factory=list)  # structured hard-blocks
    nlc_blocked_slots        : list[int] = field(default_factory=list)  # NLC-derived blocks
    nlc_soft_penalty_slots   : dict[int, float] = field(default_factory=dict)  # slot → penalty weight
    natural_language_constraints: list = field(default_factory=list)  # NaturalLanguageConstraint[]
    energy_matrix            : list[float] = field(default_factory=list)

    def __post_init__(self):
        if not self.energy_matrix:
            self.energy_matrix = self._build_circadian_curve()

    @property
    def all_blocked_slots(self) -> set[int]:
        """Union of structured and NLC-derived hard blocks."""
        return set(self.blocked_slots) | set(self.nlc_blocked_slots)

    def energy_at(self, abs_slot: int) -> float:
        base = self.energy_matrix[abs_slot % SLOTS_PER_DAY]
        # Apply soft penalties from NLC (e.g. "prefer not to work late")
        penalty = self.nlc_soft_penalty_slots.get(abs_slot, 0.0)
        return max(0.0, base - penalty)
```

### 3.5 ScheduleBlock (Output)

What the frontend renders and the chat agent operates on.

```python
@dataclass
class ScheduleBlock:
    task_id   : str
    goal_id   : str
    title     : str
    day       : str
    start     : str
    end       : str
    load      : str         # "high" | "medium" | "low"
    weight    : float
    reasoning : str         # XAI trace
```

---

## 4. GOAL DECOMPOSITION PIPELINE

This is the new layer not present in v1. Agent B takes each raw goal and produces a structured task DAG before anything reaches the solver.

### 4.1 Decomposition Schema

Agent B is prompted with a structured output schema. For each goal it must return:

```json
{
  "goal_id": "g1",
  "sub_tasks": [
    {
      "id": "g1_t1",
      "title": "Research half-marathon training plans",
      "duration_hours": 1.0,
      "deadline_days_from_now": 1,
      "priority_within_goal": 0.9,
      "cognitive_load_hint": { "mental": 0.5, "physical": 0.0, "effort": 0.4 },
      "dependencies": [],
      "flexibility": 0.9
    },
    {
      "id": "g1_t2",
      "title": "Week 1 long run (8km)",
      "duration_hours": 1.25,
      "deadline_days_from_now": 7,
      "priority_within_goal": 1.0,
      "cognitive_load_hint": { "mental": 0.2, "physical": 0.9, "effort": 0.7 },
      "dependencies": ["g1_t1"],
      "flexibility": 0.6
    }
  ]
}
```

### 4.2 Decomposition Rules (enforced in prompt + post-processing)

1. **Sub-tasks must be atomic.** Each sub-task should be schedulable in a single contiguous block (max 4 hours). If a goal requires more, break it into multiple sessions with explicit dependencies.
2. **Dependencies form a DAG.** Circular dependencies are detected post-parse and flagged back to Agent B for correction.
3. **Priority flows from goal to sub-task.** A sub-task's final priority is: `goal.priority × sub_task.priority_within_goal`.
4. **Deadlines cascade.** If a goal has a deadline, the final sub-task in the dependency chain inherits it. Earlier sub-tasks get intermediate deadlines computed as `deadline - estimated_buffer`.
5. **Constraints are applied before decomposition.** If the user said "no work after 7pm", Agent B annotates relevant tasks with `flexibility: 0.0` and a restricted time window — it does not leave this to the solver to figure out.

### 4.3 Multi-Goal Conflict Detection

Before passing to the solver, a pre-check computes whether the total scheduled hours across all goals fit within the user's available (non-sleep, non-anchor) time:

```
available_slots = WEEK_SLOTS
                - sleep_slots
                - anchor_slots
                - blocked_slots

required_slots  = Σ task.duration_slots  for all non-anchor tasks

if required_slots > available_slots:
    → flag overload to user
    → suggest: extend deadline, reduce scope, or deprioritize goals
```

This prevents the solver from being handed an impossible problem.

### 4.4 Hallucination Mitigation

Agent B's output is the most dangerous hallucination surface in the system. A wrong dependency doesn't crash anything — it just produces a subtly broken schedule. The following measures are applied in layers, from generation through to user confirmation.

#### 4.4.1 Structured Output + Schema Validation (required)

Agent B must never return free text. All output is forced into the JSON schema defined in §4.1 and validated via Pydantic before it touches the solver. Validation rules enforced programmatically:

- Dependency IDs must reference only task IDs present in the same response
- Duration bounded to `[0.25h, 4.0h]` — no sub-quarter-hour tasks, no marathon single sessions
- Priority must be `∈ [0.0, 1.0]`
- `flexibility` must be `∈ [0.0, 1.0]`

Any field outside these bounds is treated as a hallucination signal. On validation failure the call is rejected and retried (max 3 attempts) with the specific failure reason appended to the prompt.

```python
from pydantic import BaseModel, Field, field_validator
from typing import Annotated

class SubTaskSchema(BaseModel):
    id                     : str
    title                  : str
    duration_hours         : Annotated[float, Field(ge=0.25, le=4.0)]
    deadline_days_from_now : Annotated[int,   Field(ge=0)]
    priority_within_goal   : Annotated[float, Field(ge=0.0, le=1.0)]
    flexibility            : Annotated[float, Field(ge=0.0, le=1.0)]
    dependencies           : list[str]

    @field_validator("dependencies", mode="after")
    @classmethod
    def deps_must_exist(cls, deps, info):
        # validated against sibling task IDs in post-parse step
        return deps

class GoalDecompositionSchema(BaseModel):
    goal_id   : str
    sub_tasks : list[SubTaskSchema]

    def validate_dependency_refs(self):
        ids = {t.id for t in self.sub_tasks}
        for t in self.sub_tasks:
            for dep in t.dependencies:
                if dep not in ids:
                    raise ValueError(f"Task '{t.id}' references unknown dependency '{dep}'")
```

#### 4.4.2 Constrained Decoding

Use the Anthropic API's structured output / tool-use mode rather than asking for JSON in a system prompt. This enforces schema conformance at the token-generation level, eliminating a class of hallucination before parsing even occurs.

```python
# Prefer this over "respond in JSON format"
response = client.messages.create(
    model="claude-sonnet-4-20250514",
    tools=[{
        "name": "decompose_goal",
        "description": "Break a goal into schedulable sub-tasks",
        "input_schema": GoalDecompositionSchema.model_json_schema()
    }],
    tool_choice={"type": "tool", "name": "decompose_goal"},
    messages=[{"role": "user", "content": prompt}]
)
```

#### 4.4.3 One Goal Per Call

Batching multiple goals into a single Agent B call is the primary cause of cross-goal dependency hallucination. The model confabulates relationships between tasks from unrelated goals when holding too much context at once.

```
Correct:  one API call per goal → merge DAGs post-parse
Wrong:    all goals in one call → single DAG output
```

Cross-goal dependencies (e.g. "finish iOS auth" unlocks "demo to investors") are identified in a dedicated second pass, which is a simpler reasoning task and hallucinates far less.

#### 4.4.4 Chain-of-Thought Before Schema

Agent B is prompted to reason in plain English before producing structured output. The two-call pattern:

```
Call 1 — reasoning pass:
  "Think through what steps are needed for this goal and
   why each depends on the previous. Be explicit about
   any steps that can happen in parallel."

Call 2 — schema pass (takes Call 1 output as context):
  "Now encode your reasoning as structured output
   conforming to the schema."
```

CoT surfaces bad dependency reasoning before it gets encoded into the DAG. Single-call CoT (`<thinking>` block + JSON) is an acceptable alternative at lower latency cost.

#### 4.4.5 Cycle Detection as a Hard Gate

After Agent B returns the DAG, cycle detection runs via Kahn's algorithm before any downstream processing. A cycle is a definitive hallucination — logically impossible.

```python
from collections import deque

def detect_cycle(sub_tasks: list[SubTaskSchema]) -> list[str] | None:
    in_degree = {t.id: 0 for t in sub_tasks}
    graph     = {t.id: [] for t in sub_tasks}
    for t in sub_tasks:
        for dep in t.dependencies:
            graph[dep].append(t.id)
            in_degree[t.id] += 1

    queue    = deque(tid for tid, deg in in_degree.items() if deg == 0)
    visited  = 0
    while queue:
        node = queue.popleft()
        visited += 1
        for neighbor in graph[node]:
            in_degree[neighbor] -= 1
            if in_degree[neighbor] == 0:
                queue.append(neighbor)

    if visited != len(sub_tasks):
        # Cycle exists — identify involved nodes
        cycle_nodes = [tid for tid, deg in in_degree.items() if deg > 0]
        return cycle_nodes
    return None
```

On cycle detection, retry Agent B with: `"Your previous response contained a cycle involving tasks {cycle_nodes}. A task cannot depend on itself or on a task that depends on it. Fix this."`

#### 4.4.6 Self-Consistency Sampling

For the initial onboarding decomposition (high stakes, runs once), call Agent B three times at `temperature > 0` and take the majority vote on dependency structure. If outputs diverge significantly, flag for user review.

```
3 calls → compare dependency edges across responses
≥ 2/3 agree on edge  → include it
< 2/3 agree          → drop edge, surface to user as optional
```

This is expensive and not used for chat-triggered re-decomposition — only for the initial goal setup.

#### 4.4.7 Prompt-Level Guardrails

Specific instructions in Agent B's system prompt that measurably reduce hallucination:

- **Negative examples:** Show an example of a bad decomposition (invented dependency, unrealistic duration) and explain why it's wrong — not just a good example
- **Explicit prohibitions:** "Do not invent dependencies that are not logically necessary. If two tasks can be done in any order, do not add a dependency between them."
- **Duration anchors:** "A typical literature review session is 1–2 hours. A gym session is 45–90 minutes. A coding session should not exceed 3 hours."
- **Atomicity rule:** "Each sub-task must be completable in a single sitting. If a task would take more than 4 hours, split it into named sessions with an explicit dependency."

#### 4.4.8 User Confirmation as Final Gate

Before the solver runs, the decomposed sub-task list is shown to the user in plain English — not JSON, not a graph. Example:

```
To achieve "Run a half marathon in 8 weeks", I've planned:

  1. Research training plans (1h) — do by tomorrow
  2. Week 1 long run, 8km (1.25h) — depends on 1
  3. Week 1 interval session (45m) — depends on 1
  ...

Does this look right? You can add, remove, or reorder steps.
```

This turns the user into a zero-cost hallucination detector for the cases that matter most, and builds trust in the product before any schedule is generated.

#### 4.4.9 Priority Order

In order of implementation priority:

| Priority | Method | Effort | Impact |
|---|---|---|---|
| 1 | Structured output + Pydantic validation | Low | High |
| 2 | Constrained decoding (tool-use mode) | Low | High |
| 3 | One goal per call | Low | High |
| 4 | Cycle detection hard gate | Low | High |
| 5 | User confirmation UI | Medium | High |
| 6 | CoT before schema | Low | Medium |
| 7 | Prompt-level guardrails | Low | Medium |
| 8 | Self-consistency sampling | High | Medium |

Methods 1–5 should be implemented before launch. 6–7 are low-effort additions. 8 is optional and only warranted if early users report frequent decomposition errors.

---

## 5. NATURAL LANGUAGE CONSTRAINT PARSER

This is new in v3. Agent C handles free-text constraints entered by the user — inputs like "1 hour travelling to college each side" or "I can't focus on Mondays" that don't fit structured pickers but contain real scheduling information.

### 5.1 NaturalLanguageConstraint Data Model

```python
from enum import Enum
from dataclasses import dataclass, field
from typing import Optional

class NLCType(str, Enum):
    HARD_BLOCK     = "hard_block"      # removes slots entirely
    SOFT_PREFERENCE = "soft_preference" # adds penalty weight to slots
    ENERGY_NOTE    = "energy_note"     # adjusts energy model
    RECURRING_COST = "recurring_cost"  # time cost relative to anchor event

class NLCRecurrence(str, Enum):
    DAILY    = "daily"
    WEEKDAYS = "weekdays"
    WEEKENDS = "weekends"
    ONCE     = "once"
    CUSTOM   = "custom"   # specific days, resolved post-parse

@dataclass
class NaturalLanguageConstraint:
    id                   : str
    raw_text             : str         # original user input
    nlc_type             : NLCType
    duration_minutes     : int         # per occurrence
    recurrence           : NLCRecurrence
    time_hint            : str         # "morning" | "evening" | "morning_and_evening" | "unspecified"
    paired_with          : str | None  # anchor event name if relative constraint
    confidence           : float       # 0.0–1.0
    interpretation       : str         # plain English XAI confirmation shown to user
    resolved_slots       : list[int] = field(default_factory=list)   # populated post-parse
    penalty_weight       : float = 0.0  # used if nlc_type = SOFT_PREFERENCE
    requires_confirmation: bool = True  # always confirm until confidence >= 0.85
```

### 5.2 Parsing Pipeline

Agent C runs immediately after the user submits the constraints screen. Each free-text constraint is parsed independently.

```
Free-text input: "1 hour travelling to college each side"
        │
        ▼
[Step 1] LLM Parse → NLCParseResult JSON
        │
        ▼
[Step 2] Schema validation (Pydantic)
        │
        ▼
[Step 3] Slot resolution
         → anchor lookup (find "college" in anchor tasks)
         → compute affected slots per recurrence
        │
        ▼
[Step 4] Confidence check
         ≥ 0.85 → auto-apply
         ≥ 0.60 → show confirmation card to user
         < 0.60 → flag and ask user to rephrase
        │
        ▼
[Step 5] Merge into UserProfile
         hard_block      → nlc_blocked_slots
         soft_preference → nlc_soft_penalty_slots
         energy_note     → energy_matrix adjustment
```

### 5.3 LLM Parse Prompt

Agent C is called with structured output / tool-use mode (same pattern as Agent B — see §4.4.2):

```python
NLC_PARSE_SCHEMA = {
    "name": "parse_constraint",
    "description": "Parse a natural language scheduling constraint",
    "input_schema": {
        "type": "object",
        "properties": {
            "nlc_type": {
                "type": "string",
                "enum": ["hard_block", "soft_preference", 
                         "energy_note", "recurring_cost"]
            },
            "duration_minutes": {"type": "integer", "minimum": 0},
            "recurrence": {
                "type": "string",
                "enum": ["daily", "weekdays", "weekends", "once", "custom"]
            },
            "time_hint": {
                "type": "string",
                "enum": ["morning", "evening", "morning_and_evening",
                         "afternoon", "unspecified"]
            },
            "paired_with": {"type": ["string", "null"]},
            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
            "interpretation": {"type": "string"}
        },
        "required": ["nlc_type", "duration_minutes", "recurrence",
                     "time_hint", "confidence", "interpretation"]
    }
}

NLC_SYSTEM_PROMPT = """
You are a scheduling constraint parser. Given a natural language 
constraint, extract its structured meaning for a weekly calendar.

Rules:
- "hard_block": removes time entirely (travel, commute, fixed appointments)
- "soft_preference": reduces desirability of slots (prefer not to, try to avoid)
- "energy_note": affects energy level, not slot availability
- "recurring_cost": time cost paired with another event

For "paired_with": if the constraint references another activity 
("before college", "after gym"), extract that activity name exactly.
If no pairing, return null.

For "interpretation": write a single plain-English sentence explaining 
exactly what will be blocked or penalized. This is shown to the user 
for confirmation. Be specific about days and times.

Examples:
Input: "1 hour travelling to college each side"
Output: {
  "nlc_type": "recurring_cost",
  "duration_minutes": 60,
  "recurrence": "weekdays",
  "time_hint": "morning_and_evening",
  "paired_with": "college",
  "confidence": 0.91,
  "interpretation": "Block 1 hour before and 1 hour after any 
   college anchor event on weekdays for travel time."
}

Input: "I can't focus on Monday mornings"
Output: {
  "nlc_type": "soft_preference",
  "duration_minutes": 180,
  "recurrence": "custom",
  "time_hint": "morning",
  "paired_with": null,
  "confidence": 0.83,
  "interpretation": "Reduce scheduling priority for high-demand 
   tasks on Monday mornings (08:00–12:00)."
}

Input: "no screens after 9pm"
Output: {
  "nlc_type": "hard_block",
  "duration_minutes": 120,
  "recurrence": "daily",
  "time_hint": "evening",
  "paired_with": null,
  "confidence": 0.95,
  "interpretation": "Block all task scheduling after 21:00 daily."
}
"""
```

### 5.4 Slot Resolution

After parsing, resolved_slots are computed from the `NLCParseResult`:

```python
def resolve_nlc_slots(nlc: NaturalLanguageConstraint,
                      anchor_tasks: list[Task],
                      profile: UserProfile) -> list[int]:
    slots = []
    dur   = nlc.duration_minutes // SLOT_MINUTES

    if nlc.nlc_type == NLCType.RECURRING_COST and nlc.paired_with:
        # Find anchor events matching paired_with
        anchors = [t for t in anchor_tasks
                   if nlc.paired_with.lower() in t.title.lower()]
        for anchor in anchors:
            if "morning" in nlc.time_hint or "morning_and_evening" in nlc.time_hint:
                # Block dur slots BEFORE anchor start
                start = max(0, anchor.assigned_start - dur)
                slots.extend(range(start, anchor.assigned_start))
            if "evening" in nlc.time_hint or "morning_and_evening" in nlc.time_hint:
                # Block dur slots AFTER anchor end
                end = min(WEEK_SLOTS, anchor.assigned_end + dur)
                slots.extend(range(anchor.assigned_end, end))

    elif nlc.nlc_type == NLCType.HARD_BLOCK:
        # Resolve time_hint + recurrence to absolute slots
        slots = _resolve_time_hint_to_slots(
            nlc.time_hint, nlc.recurrence, nlc.duration_minutes, profile)

    return sorted(set(slots))


def _resolve_time_hint_to_slots(time_hint: str, recurrence: str,
                                 duration_minutes: int,
                                 profile: UserProfile) -> list[int]:
    TIME_HINT_MAP = {
        "morning"           : (time_to_slot(6),  time_to_slot(12)),
        "afternoon"         : (time_to_slot(12), time_to_slot(17)),
        "evening"           : (time_to_slot(17), time_to_slot(23)),
        "morning_and_evening": None,   # handled separately
        "unspecified"       : (0, SLOTS_PER_DAY),
    }
    RECURRENCE_DAYS = {
        "daily"    : list(range(7)),
        "weekdays" : [0, 1, 2, 3, 4],
        "weekends" : [5, 6],
        "once"     : [0],   # defaults to Monday; user confirms
    }
    days  = RECURRENCE_DAYS.get(recurrence, list(range(7)))
    slots = []
    if time_hint == "morning_and_evening":
        for hint in ["morning", "evening"]:
            s, e = TIME_HINT_MAP[hint]
            dur  = duration_minutes // SLOT_MINUTES
            for day in days:
                base = day * SLOTS_PER_DAY
                slots.extend(range(base + s, base + s + dur))
    else:
        s, e = TIME_HINT_MAP.get(time_hint, (0, SLOTS_PER_DAY))
        dur  = duration_minutes // SLOT_MINUTES
        for day in days:
            base = day * SLOTS_PER_DAY
            slots.extend(range(base + s, base + s + dur))
    return slots
```

### 5.5 Merging into UserProfile

After slot resolution and user confirmation, constraints are merged:

```python
def apply_nlc_to_profile(nlc: NaturalLanguageConstraint,
                         profile: UserProfile) -> None:
    if nlc.nlc_type in (NLCType.HARD_BLOCK, NLCType.RECURRING_COST):
        profile.nlc_blocked_slots.extend(nlc.resolved_slots)
        profile.nlc_blocked_slots = sorted(set(profile.nlc_blocked_slots))

    elif nlc.nlc_type == NLCType.SOFT_PREFERENCE:
        for slot in nlc.resolved_slots:
            existing = profile.nlc_soft_penalty_slots.get(slot, 0.0)
            # Penalties stack additively, capped at 0.5 to preserve scheduling
            profile.nlc_soft_penalty_slots[slot] = min(0.5, existing + nlc.penalty_weight)

    elif nlc.nlc_type == NLCType.ENERGY_NOTE:
        # Reduce energy directly in matrix for affected slots
        for slot in nlc.resolved_slots:
            day_slot = slot % SLOTS_PER_DAY
            profile.energy_matrix[day_slot] = max(
                0.0, profile.energy_matrix[day_slot] - 0.2)

    profile.natural_language_constraints.append(nlc)
```

### 5.6 Confidence Thresholding

Mirrors the same threshold pattern used in Schedule Extraction (§6.3):

```
confidence >= 0.85  → auto-applied, shown as confirmed pill in UI
confidence >= 0.60  → shown to user as pending confirmation card
confidence <  0.60  → flagged, user prompted to rephrase or clarify
```

### 5.7 XAI Confirmation UI

Every applied NLC is shown in the constraints screen as a parsed pill:

```
"🚌 1hr commute · Weekdays · AM + PM  ×"
✓ Interpreted as: Block 1hr before and after college anchors on weekdays
```

The confirmation string comes directly from the `interpretation` field — the same text the LLM generated during parsing. This keeps the explanation grounded in the actual parse result, not a separate post-hoc description.

### 5.8 Chat Interface Integration

Agent C is also invoked from the chat interface when the user expresses a new constraint conversationally:

```
User: "Actually I have a dentist appointment every Tuesday at 2pm"
        │
        ▼
Chat Agent classifies intent: "new_constraint"
        │
        ▼
Agent C parses → NaturalLanguageConstraint
        │
        ▼
Confidence check → show confirmation if < 0.85
        │
        ▼
apply_nlc_to_profile() → partial solver re-run
        │
        ▼
Chat responds: "Got it — blocked Tuesday 2:00–3:00pm weekly. 
               Moved your iOS session to Tuesday 4pm instead."
```

---

## 6. SCHEDULE EXTRACTION AGENT

### 5.1 Input Handling

Agent A accepts any of: PNG, JPG, PDF (single page), or screenshot. It is invoked with a vision-capable model and a structured extraction prompt.

### 5.2 Extraction Prompt Contract

Agent A must return a JSON array conforming to:

```json
[
  {
    "title": "Physics Lecture",
    "day": "Monday",
    "start_time": "09:00",
    "end_time": "10:30",
    "domain": "Academic",
    "is_recurring": true,
    "confidence": 0.95
  }
]
```

### 5.3 Confidence Thresholding

```
confidence >= 0.85  → auto-accepted as anchor
confidence >= 0.60  → shown to user for confirmation
confidence <  0.60  → flagged and skipped; user prompted to enter manually
```

### 5.4 Conversion to AnchorTask

Once confirmed, each extracted event is converted to a `Task` with `is_anchor=True`:

```python
def to_anchor_task(event: ExtractedEvent, profile: UserProfile) -> Task:
    day_offset  = DAY_INDEX[event.day] * SLOTS_PER_DAY
    start_slot  = day_offset + time_to_slot(event.start_time)
    end_slot    = day_offset + time_to_slot(event.end_time)
    return Task(
        id             = f"anchor_{slugify(event.title)}",
        title          = event.title,
        goal_id        = "existing_schedule",
        goal_domain    = Domain(event.domain),
        tlx            = NASATLXScore(),   # default; not used for anchors
        duration_slots = end_slot - start_slot,
        deadline_slot  = end_slot,
        priority       = 1.0,
        flexibility    = 0.0,
        is_anchor      = True,
        assigned_start = start_slot,
    )
```

---

## 7. COGNITIVE LOAD SCORING (NASA-TLX)

Every task carries a `NASATLXScore` used to match it to energy-appropriate time slots.

### 6.1 Dimensions and Weights

Based on Hart & Staveland (1988):

| Dimension | Weight |
|---|---|
| Mental demand | 0.26 |
| Physical demand | 0.10 |
| Temporal demand | 0.22 |
| Effort | 0.22 |
| Frustration | 0.20 |

```
TLX(i) = 0.26·mental + 0.10·physical + 0.22·temporal + 0.22·effort + 0.20·frustration

Load classification:
  TLX >= 0.60  →  HIGH   (deep work, requires peak energy)
  TLX >= 0.35  →  MEDIUM
  TLX <  0.35  →  LOW    (admin, errands, can run in low-energy slots)
```

### 6.2 Agent B TLX Estimation

Agent B provides `cognitive_load_hint` values per sub-task. These are mapped to a `NASATLXScore`:

```python
@dataclass
class NASATLXScore:
    mental_demand   : float = 0.5
    physical_demand : float = 0.1
    temporal_demand : float = 0.5
    effort          : float = 0.5
    frustration     : float = 0.3

    _W = {
        "mental_demand": 0.26, "physical_demand": 0.10,
        "temporal_demand": 0.22, "effort": 0.22, "frustration": 0.20
    }

    @property
    def composite(self) -> float:
        return sum(self._W[k] * getattr(self, k) for k in self._W)

    @property
    def load_class(self) -> CognitiveLoad:
        c = self.composite
        return CognitiveLoad.HIGH if c >= 0.6 else \
               CognitiveLoad.MEDIUM if c >= 0.35 else CognitiveLoad.LOW
```

---

## 8. ENERGY MODEL (TWO-PROCESS CIRCADIAN)

Based on Borbély (1982). Determines alertness A(t) at each time slot.

### 7.1 Components

```
Process C (circadian oscillator):
  C(t) = 0.5 + 0.5 · sin(2π(t − φ) / 24)
  φ = 4.0   → peak at ~10am

Process S (sleep pressure):
  S(t) = min(0.4, hours_awake(t) · 0.02)
  Builds linearly while awake; resets on sleep.

Post-lunch dip (1pm–3pm):
  L(t) = 0.15 · sin(π(t − 13) / 2)   if 13 ≤ t ≤ 15, else 0

Alertness:
  A(t) = 0                                  if in sleep window
  A(t) = clamp(C(t) − S(t) − L(t), 0, 1)  otherwise
```

### 7.2 Usage in Scheduling

A(t) is pre-computed once per `UserProfile` into an `energy_matrix` of 96 floats (one per 15-min slot). The solver uses it in the weight function E(i,s) = 1 − |A(s) − TLX(i)| to match task demand to available energy.

---

## 9. CSP FORMULATION

The scheduling problem is a Constraint Satisfaction Problem:

```
X = {x1, x2, ..., xn}     — variables: tasks to schedule
D = {D1, D2, ..., Dn}     — domains: feasible start slots per task
C = {c1, c2, ..., ck}     — constraints
```

### 8.1 Time Discretization

```
SLOT_MINUTES  = 15
SLOTS_PER_DAY = 96     (24 × 4)
WEEK_SLOTS    = 672    (96 × 7)

slot_to_hour(s) = (s × 15) / 60
hour_to_slot(h) = floor(h × 4)
```

### 8.2 Task Tuple

```
task_i = (id, goal_id, duration_slots, deadline_slot, priority, flexibility, tlx, dependencies, is_anchor)
```

### 8.3 Constraints

```
C1 — No overlap:
  ∀ i ≠ j : start_i + dur_i ≤ start_j  OR  start_j + dur_j ≤ start_i

C2 — DAG precedence:
  ∀ j ∈ deps(i) : start_j + dur_j ≤ start_i

C3 — No sleep:
  ∀ k ∈ [start_i, start_i + dur_i) : k mod 96 ∉ sleep_slots

C4 — No structured blocked slots:
  ∀ k ∈ [start_i, start_i + dur_i) : k ∉ profile.blocked_slots

C5 — No NLC-derived blocked slots:
  ∀ k ∈ [start_i, start_i + dur_i) : k ∉ profile.nlc_blocked_slots
  (commute windows, hard-block NLCs, recurring costs)

C6 — Anchor immutability:
  is_anchor(i) = true → |D_i| = 1  (singleton domain, never reassigned)

C7 — Deadline:
  start_i + dur_i ≤ deadline_slot_i
```

C4 encodes structured user constraint strings ("no work after 7pm") as explicit blocked slot sets, resolved during the Constraints screen. C5 encodes NLC-derived blocks from Agent C — both resolve to the same slot-level representation and are treated identically by the solver. The only difference is their provenance, which is preserved for XAI tracing.

---

## 10. SOLVER PIPELINE

The solver runs in four passes. Each pass feeds the next.

```
Input: tasks[] (anchors + decomposed sub-tasks), user_profile
  │
  ├─[Pre-step] NLC Resolution
  │   → apply_nlc_to_profile() for all confirmed NLCs
  │   → profile.nlc_blocked_slots and nlc_soft_penalty_slots populated
  │
  ├─[Pre-check] Feasibility: required_slots vs available_slots
  │   └─ ABORT if overloaded → return conflict report to user
  │
  ▼
[Pass 1] AC-3 Arc Consistency
  → Prune infeasible start slots from each task's domain
  → Respects profile.all_blocked_slots (structured + NLC combined)
  → If any domain collapses to ∅ → mark task unschedulable
  → Compute MRV ordering for Pass 2
  │
  ▼
[Pass 2] DP Weighted Interval Scheduling (GPI)
  → For each task domain, generate candidate (task, slot) intervals
  → W(i,s) energy term incorporates NLC soft penalties via profile.energy_at()
  → Run O(n log n) DP with GPI O(n) predecessor lookup
  → Assign best non-overlapping subset by weight W(i,s)
  │
  ▼
[Pass 3] Min-Conflicts + Tabu Search
  → For tasks not placed by DP (domain conflicts)
  → Conflict function respects profile.all_blocked_slots
  → Iterative repair with tabu list (tenure=7)
  → If total_conflicts > 0 after max_steps → escalate to user
  │
  ▼
[Pass 4] XAI Trace Generation
  → For each assigned (task, slot) → compute reasoning_trace()
  → If slot was chosen partly due to NLC avoidance, trace notes it:
     e.g. "Tuesday 2pm avoided — commute window (NLC)"
  │
  ▼
Output: ScheduleBlock[]
```

---

## 11. OPTIMIZATION ALGORITHMS

### 10.1 Weight Function W(i, s)

TOPSIS-inspired composite score for each (task, candidate slot) pair. Drives DP optimization.

```
W(i, s) = α·U(i) + β·E(i,s) + γ·D(i) + δ·P(i)

U(i)   = urgency       = clamp(1 − (deadline(i) − now) / WEEK_SLOTS, 0, 1)
E(i,s) = energy match  = 1 − |A(s) − TLX(i)|
         where A(s) = profile.energy_at(s)
         (already incorporates NLC soft penalties via UserProfile.energy_at())
D(i)   = goal priority ∈ [0, 1]
P(i)   = rigidity      = 1 − flexibility(i)

Coefficients (sum to 1):
  α = 0.30   urgency
  β = 0.35   energy match   ← most important
  γ = 0.25   goal priority
  δ = 0.10   rigidity
```

NLC soft preferences surface through E(i,s) automatically — `profile.energy_at(s)` subtracts `nlc_soft_penalty_slots[s]` before returning, so slots the user prefers to avoid receive lower energy scores and are naturally deprioritized by the DP without requiring special handling.

### 10.2 AC-3 Arc Consistency (Mackworth 1977)

Prunes infeasible domain values before search. Complexity: O(e·d³) where e = arcs, d = max domain size.

```
queue ← all constraint arcs (Xi, Xj)
while queue ≠ ∅:
  (Xi, Xj) ← dequeue
  if REVISE(Xi, Xj):
    if D(Xi) = ∅: return FAILURE
    for each Xk neighbor of Xi, k ≠ j:
      enqueue(Xk, Xi)

REVISE(Xi, Xj):
  for each x ∈ D(Xi):
    if ∄ y ∈ D(Xj) s.t. (x, y) satisfies all constraints:
      D(Xi) ← D(Xi) \ {x}
  return whether any value was removed
```

**MRV + Degree Heuristic** orders tasks for DP: sort by (|D(Xi)|, −degree(Xi)) — most constrained first, tiebroken by most edges.

### 10.3 DP Weighted Interval Scheduling (GPI)

Given intervals I = {(s_i, e_i, w_i)} — find max-weight non-overlapping subset.

**GPI predecessor computation** (O(n), two-pointer):
```
Sort intervals by end time → E[1..n]
j ← 0
for i = 1 to n:
  while j < n AND E[S[j]].end ≤ E[i].start: j ← j + 1
  p[i] ← j
```

**DP recurrence:**
```
OPT[0] = 0
for i = 1 to n:
  OPT[i] = max(OPT[i−1],  w_i + OPT[p[i]])
             └─ skip i ─┘  └── include i ──┘
```

**Backtrack** walks OPT[] to recover the selected intervals.

### 10.4 Min-Conflicts + Tabu Search

Repairs tasks the DP could not place due to remaining conflicts.

**Conflict score:**
```
C(i, s) = Σ_{j≠i} 𝟙[overlap]
         + 5  · Σ_{j∈deps(i)} 𝟙[precedence violation]
         + 999 · 𝟙[sleep violation]
         + 999 · 𝟙[blocked slot violation]
         + 999 · 𝟙[out of bounds]
```

**Algorithm:**
```
while step < max_steps:
  conflicting ← {i : C(i, assigned_i) > 0, not anchor}
  if conflicting = ∅: return assignment   ← done

  i  ← random choice from conflicting
  s* ← argmin_s C(i, s) over candidate slots

  if plateau (best_s no better than current):
    s* ← best non-tabu candidate
    tabu_list[(i, assigned_i)] ← step + 7

  assigned_i ← s*
  step ← step + 1
```

---

## 12. XAI REASONING TRACES

Every `ScheduleBlock` carries a human-readable explanation derived from W(i,s) components — not generated by a separate LLM call.

```python
def reasoning_trace(task, slot, profile, current_slot) -> str:
    energy    = profile.energy_at(slot)
    demand    = task.tlx.composite
    match     = 1.0 - abs(energy - demand)
    days_left = max(1, task.deadline_slot - current_slot) * 15 // (60*24)
    w         = compute_weight(task, slot, profile, current_slot)

    parts = []
    if match > 0.75:
        parts.append(f"energy ({energy:.0%}) closely matches task demand ({demand:.0%})")
    elif energy >= 0.7:
        parts.append(f"slot is in peak energy window ({energy:.0%})")
    else:
        parts.append(f"low-demand task placed in lower-energy slot ({energy:.0%})")

    if days_left <= 3:   parts.append(f"deadline in {days_left}d — high urgency")
    elif days_left <= 7: parts.append(f"deadline this week ({days_left}d away)")
    if task.dependencies:
        parts.append("all dependencies resolved before this block")
    if task.tlx.load_class == CognitiveLoad.HIGH:
        parts.append("deep work placed in focus peak")

    return f"{day} {time} | {'; '.join(parts)} | W={w:.3f}"
```

This keeps explanations honest: they reflect the actual optimization decision, not a post-hoc story.

---

## 13. CHAT RE-OPTIMIZATION INTERFACE

The chat agent is a thin intent-parsing layer that mutates constraints and triggers a solver re-run.

### 12.1 Intent Categories

| Intent | Example | Solver Action |
|---|---|---|
| Reschedule task | "Move my run to Friday" | Pin task to Friday slots, re-run |
| Block time | "Keep Thursday afternoon free" | Add slots to `blocked_slots`, re-run |
| Add task | "Add a 1hr call with Sam on Tuesday" | Create new Task, re-run |
| Remove task | "Drop the admin block" | Remove task from set, re-run |
| Change goal priority | "Focus more on fitness this week" | Re-weight goal priority, re-run |
| Soft preference | "I'd prefer not to work on weekends" | Reduce flexibility of weekend slots, re-run |

### 12.2 Re-optimization Scope

Full re-runs are expensive. The chat agent attempts partial re-optimization first:

```
If only 1–2 tasks are affected by the intent:
  → partial re-run: re-solve affected tasks only, keep rest fixed
Else:
  → full re-run: re-run complete solver pipeline
```

### 12.3 Response Format

The chat agent responds with: (a) what changed, (b) what trade-offs were made, (c) the updated schedule diff. It does not reproduce the full schedule in text — it references blocks by name and day.

---

## 14. FULL REFERENCE CODE

```python
from __future__ import annotations
import math, random
from dataclasses import dataclass, field
from typing import Optional
from collections import deque
from enum import Enum

# ── CONSTANTS ─────────────────────────────────────────────────────────────────

SLOT_MINUTES  = 15
SLOTS_PER_DAY = 96
WEEK_SLOTS    = 672
DAY_NAMES     = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]

def time_to_slot(hour: float) -> int:
    return int(hour * (60 / SLOT_MINUTES))

def slot_to_time(slot: int) -> str:
    minutes = slot * SLOT_MINUTES
    h, m = divmod(minutes, 60)
    return f"{h % 24:02d}:{m:02d}"

class Domain(str, Enum):
    ACADEMIC     = "Academic"
    PROFESSIONAL = "Professional"
    FITNESS      = "Fitness"
    PERSONAL     = "Personal"

class CognitiveLoad(str, Enum):
    HIGH   = "high"
    MEDIUM = "medium"
    LOW    = "low"

# ── NASA-TLX ──────────────────────────────────────────────────────────────────

@dataclass
class NASATLXScore:
    mental_demand   : float = 0.5
    physical_demand : float = 0.1
    temporal_demand : float = 0.5
    effort          : float = 0.5
    frustration     : float = 0.3

    _W = {"mental_demand":0.26,"physical_demand":0.10,
          "temporal_demand":0.22,"effort":0.22,"frustration":0.20}

    @property
    def composite(self) -> float:
        return sum(self._W[k] * getattr(self, k) for k in self._W)

    @property
    def load_class(self) -> CognitiveLoad:
        c = self.composite
        return CognitiveLoad.HIGH if c >= 0.6 else \
               CognitiveLoad.MEDIUM if c >= 0.35 else CognitiveLoad.LOW

# ── DATA MODELS ───────────────────────────────────────────────────────────────

@dataclass
class Goal:
    id        : str
    raw_text  : str
    domain    : Domain
    priority  : float
    deadline  : Optional[int] = None   # absolute slot, if any
    sub_tasks : list = field(default_factory=list)

@dataclass
class Task:
    id             : str
    title          : str
    goal_id        : str
    goal_domain    : Domain
    tlx            : NASATLXScore
    duration_slots : int
    deadline_slot  : int
    priority       : float
    flexibility    : float = 0.8
    dependencies   : list[str] = field(default_factory=list)
    is_anchor      : bool = False
    assigned_start : Optional[int] = None

    @property
    def assigned_end(self) -> Optional[int]:
        if self.assigned_start is None: return None
        return self.assigned_start + self.duration_slots

@dataclass
class UserProfile:
    sleep_start   : int
    sleep_end     : int
    peak_slots    : list[int] = field(default_factory=list)
    blocked_slots : list[int] = field(default_factory=list)
    energy_matrix : list[float] = field(default_factory=list)

    def __post_init__(self):
        if not self.energy_matrix:
            self.energy_matrix = self._build_circadian_curve()

    def _build_circadian_curve(self) -> list[float]:
        curve = []
        wake_hour = self.sleep_end * SLOT_MINUTES / 60.0
        for slot in range(SLOTS_PER_DAY):
            hour       = slot * SLOT_MINUTES / 60.0
            C          = 0.5 + 0.5 * math.sin(2 * math.pi * (hour - 4.0) / 24)
            hours_awake = (hour - wake_hour) % 24
            S          = min(0.4, hours_awake * 0.02)
            L          = 0.15 * math.sin(math.pi*(hour-13)/2) if 13 <= hour <= 15 else 0.0
            in_sleep   = (slot >= self.sleep_start or slot < self.sleep_end) \
                         if self.sleep_start > self.sleep_end \
                         else (self.sleep_start <= slot < self.sleep_end)
            energy = 0.0 if in_sleep else max(0.0, min(1.0, C - S - L))
            curve.append(round(energy, 4))
        return curve

    def energy_at(self, abs_slot: int) -> float:
        return self.energy_matrix[abs_slot % SLOTS_PER_DAY]

# ── WEIGHT FUNCTION ───────────────────────────────────────────────────────────

def compute_weight(task: Task, start_slot: int,
                   profile: UserProfile, current_slot: int) -> float:
    slots_remaining = max(1, task.deadline_slot - current_slot)
    U = max(0.0, min(1.0, 1 - slots_remaining / WEEK_SLOTS))
    E = 1.0 - abs(profile.energy_at(start_slot) - task.tlx.composite)
    D = task.priority
    P = 1.0 - task.flexibility
    return 0.30*U + 0.35*E + 0.25*D + 0.10*P

# ── FEASIBILITY PRE-CHECK ─────────────────────────────────────────────────────

def feasibility_check(tasks: list[Task], profile: UserProfile) -> dict:
    sleep_slots   = sum(1 for s in range(WEEK_SLOTS)
                        if profile.energy_at(s) == 0.0)
    anchor_slots  = sum(t.duration_slots for t in tasks if t.is_anchor)
    blocked       = len(profile.blocked_slots)
    available     = WEEK_SLOTS - sleep_slots - anchor_slots - blocked
    required      = sum(t.duration_slots for t in tasks if not t.is_anchor)
    return {
        "available_slots": available,
        "required_slots" : required,
        "feasible"       : required <= available,
        "slack_slots"    : available - required,
    }

# ── CSP: AC-3 + MRV ──────────────────────────────────────────────────────────

class CSPScheduler:
    def __init__(self, tasks: list[Task], profile: UserProfile):
        self.tasks   = {t.id: t for t in tasks}
        self.profile = profile
        self.domains : dict[str, set[int]] = {}
        self._init_domains()

    def _is_blocked(self, slot: int) -> bool:
        s  = slot % SLOTS_PER_DAY
        ss, se = self.profile.sleep_start, self.profile.sleep_end
        in_sleep = (s >= ss or s < se) if ss > se else (ss <= s < se)
        return in_sleep or slot in self.profile.blocked_slots

    def _init_domains(self):
        for tid, task in self.tasks.items():
            if task.is_anchor:
                self.domains[tid] = {task.assigned_start}
            else:
                valid = set()
                for s in range(WEEK_SLOTS - task.duration_slots):
                    if s + task.duration_slots <= task.deadline_slot:
                        if not any(self._is_blocked(s+k)
                                   for k in range(task.duration_slots)):
                            valid.add(s)
                self.domains[tid] = valid

    def _revise(self, xi_id: str, xj_id: str) -> bool:
        ti, tj = self.tasks[xi_id], self.tasks[xj_id]
        to_remove = set()
        for si in self.domains[xi_id]:
            has_support = False
            for sj in self.domains[xj_id]:
                overlap = si < sj + tj.duration_slots and sj < si + ti.duration_slots
                prec_ij = xj_id in ti.dependencies and not (sj + tj.duration_slots <= si)
                prec_ji = xi_id in tj.dependencies and not (si + ti.duration_slots <= sj)
                if not overlap and not prec_ij and not prec_ji:
                    has_support = True
                    break
            if not has_support:
                to_remove.add(si)
        self.domains[xi_id] -= to_remove
        return bool(to_remove)

    def ac3(self) -> bool:
        ids   = list(self.tasks.keys())
        queue = deque((a,b) for i,a in enumerate(ids) for b in ids[i+1:])
        queue.extend((b,a) for i,a in enumerate(ids) for b in ids[i+1:])
        while queue:
            xi, xj = queue.popleft()
            if self._revise(xi, xj):
                if not self.domains[xi]: return False
                for xk in ids:
                    if xk != xj: queue.append((xk, xi))
        return True

    def mrv_order(self) -> list[str]:
        def degree(tid):
            t = self.tasks[tid]
            return len(t.dependencies) + sum(
                1 for o in self.tasks.values() if tid in o.dependencies)
        unassigned = [tid for tid,t in self.tasks.items()
                      if t.assigned_start is None and not t.is_anchor]
        return sorted(unassigned,
                      key=lambda tid: (len(self.domains[tid]), -degree(tid)))

    def get_pruned_domains(self) -> dict[str, set[int]]:
        self.ac3()
        return self.domains

# ── DP: WEIGHTED INTERVAL SCHEDULING + GPI ───────────────────────────────────

@dataclass
class Interval:
    task_id: str
    start  : int
    end    : int
    weight : float
    def __lt__(self, other): return self.end < other.end

class DPScheduler:
    def __init__(self, tasks: list[Task], pruned_domains: dict[str, set[int]],
                 profile: UserProfile, current_slot: int = 0):
        self.tasks          = {t.id: t for t in tasks}
        self.pruned_domains = pruned_domains
        self.profile        = profile
        self.current_slot   = current_slot

    def _build_intervals(self) -> list[Interval]:
        intervals = []
        for tid, slots in self.pruned_domains.items():
            task = self.tasks[tid]
            if task.is_anchor and task.assigned_start is not None:
                intervals.append(Interval(tid, task.assigned_start,
                                          task.assigned_end, 1e9))
            else:
                for s in slots:
                    w = compute_weight(task, s, self.profile, self.current_slot)
                    intervals.append(Interval(tid, s, s+task.duration_slots, w))
        return intervals

    def _gpi_predecessors(self, intervals: list[Interval]) -> list[int]:
        n = len(intervals)
        p = [0] * (n + 1)
        start_sorted = sorted(range(n), key=lambda i: intervals[i].start)
        j = 0
        for i in range(n):
            while j < n and intervals[start_sorted[j]].end <= intervals[i].start:
                j += 1
            p[i+1] = j
        return p

    def solve(self) -> list[tuple[str, int]]:
        intervals = sorted(self._build_intervals())
        if not intervals: return []
        n = len(intervals)
        p = self._gpi_predecessors(intervals)
        OPT = [0.0] * (n + 1)
        for i in range(1, n+1):
            iv = intervals[i-1]
            OPT[i] = max(OPT[i-1], iv.weight + OPT[p[i]])
        selected, i = [], n
        while i > 0:
            iv = intervals[i-1]
            if iv.weight + OPT[p[i]] >= OPT[i-1]:
                selected.append(iv); i = p[i]
            else:
                i -= 1
        best: dict[str, Interval] = {}
        for iv in selected:
            if iv.task_id not in best or iv.weight > best[iv.task_id].weight:
                best[iv.task_id] = iv
        return [(tid, iv.start) for tid, iv in best.items()]

# ── MIN-CONFLICTS + TABU SEARCH ───────────────────────────────────────────────

class MinConflictsScheduler:
    def __init__(self, tasks: list[Task], profile: UserProfile,
                 max_steps: int = 200, tabu_tenure: int = 7):
        self.tasks       = {t.id: t for t in tasks}
        self.profile     = profile
        self.max_steps   = max_steps
        self.tabu_tenure = tabu_tenure
        self.assignment  : dict[str, int] = {}
        self.tabu_list   : dict[tuple, int] = {}

    def load_assignment(self, a: dict[str, int]):
        self.assignment = dict(a)

    def _is_blocked(self, slot: int, dur: int) -> bool:
        blocked = set(self.profile.blocked_slots)
        for k in range(dur):
            s = (slot+k) % SLOTS_PER_DAY
            ss, se = self.profile.sleep_start, self.profile.sleep_end
            in_sleep = (s >= ss or s < se) if ss > se else (ss <= s < se)
            if in_sleep or (slot+k) in blocked:
                return True
        return False

    def _count_conflicts(self, tid: str, slot: int) -> int:
        task = self.tasks[tid]
        c = 0
        for oid, os in self.assignment.items():
            if oid == tid: continue
            od = self.tasks[oid].duration_slots
            if slot < os+od and os < slot+task.duration_slots:
                c += 1
        for dep in task.dependencies:
            if dep in self.assignment:
                if self.assignment[dep] + self.tasks[dep].duration_slots > slot:
                    c += 5
        if self._is_blocked(slot, task.duration_slots): c += 999
        if slot + task.duration_slots > WEEK_SLOTS: c += 999
        return c

    def total_conflicts(self) -> int:
        return sum(self._count_conflicts(tid, s)
                   for tid, s in self.assignment.items())

    def solve(self) -> dict[str, int]:
        for step in range(self.max_steps):
            conflicting = [tid for tid, s in self.assignment.items()
                           if self._count_conflicts(tid, s) > 0
                           and not self.tasks[tid].is_anchor]
            if not conflicting: break
            tid  = random.choice(conflicting)
            task = self.tasks[tid]
            candidates = random.sample(
                range(WEEK_SLOTS - task.duration_slots),
                min(96, WEEK_SLOTS - task.duration_slots))
            scored = [(self._count_conflicts(tid, s),
                       (tid,s) in self.tabu_list and self.tabu_list[(tid,s)] > step,
                       s) for s in candidates]
            scored.sort(key=lambda x: (x[1], x[0]))
            best_c, _, best_slot = scored[0]
            curr_c = self._count_conflicts(tid, self.assignment[tid])
            if best_c >= curr_c:
                non_tabu = [(c,s) for c,t,s in scored if not t]
                if non_tabu:
                    best_c, best_slot = non_tabu[0]
                    self.tabu_list[(tid, self.assignment[tid])] = step + self.tabu_tenure
            self.assignment[tid] = best_slot
        return self.assignment

# ── XAI REASONING TRACE ───────────────────────────────────────────────────────

def reasoning_trace(task: Task, slot: int,
                    profile: UserProfile, current_slot: int) -> str:
    day    = DAY_NAMES[slot // SLOTS_PER_DAY]
    time   = slot_to_time(slot % SLOTS_PER_DAY)
    energy = profile.energy_at(slot)
    demand = task.tlx.composite
    match  = 1.0 - abs(energy - demand)
    days_left = max(1, task.deadline_slot - current_slot) * SLOT_MINUTES // (60*24)
    w     = compute_weight(task, slot, profile, current_slot)
    parts = []
    if match > 0.75:
        parts.append(f"energy ({energy:.0%}) matches task demand ({demand:.0%})")
    elif energy >= 0.7:
        parts.append(f"peak energy window ({energy:.0%})")
    else:
        parts.append(f"low-demand task in lower-energy slot ({energy:.0%})")
    if days_left <= 3:   parts.append(f"deadline in {days_left}d")
    elif days_left <= 7: parts.append(f"deadline this week ({days_left}d)")
    if task.dependencies:
        parts.append("dependencies resolved")
    if task.tlx.load_class == CognitiveLoad.HIGH:
        parts.append("deep work → focus peak")
    return f"{day} {time} | {'; '.join(parts)} | W={w:.3f}"

# ── PIPELINE ORCHESTRATOR ─────────────────────────────────────────────────────

@dataclass
class ScheduleBlock:
    task_id   : str
    goal_id   : str
    title     : str
    day       : str
    start     : str
    end       : str
    load      : str
    weight    : float
    reasoning : str

class ChronosScheduler:
    def __init__(self, tasks: list[Task], profile: UserProfile):
        self.tasks = tasks
        self.profile = profile
        self.unschedulable: list[str] = []

    def run(self) -> list[ScheduleBlock]:
        # Pre-check
        fc = feasibility_check(self.tasks, self.profile)
        if not fc["feasible"]:
            raise ValueError(
                f"Overloaded: need {fc['required_slots']} slots, "
                f"only {fc['available_slots']} available.")

        # Pass 1: AC-3
        csp    = CSPScheduler(self.tasks, self.profile)
        pruned = csp.get_pruned_domains()
        for tid, dom in pruned.items():
            t = next(t for t in self.tasks if t.id == tid)
            if not dom and not t.is_anchor:
                self.unschedulable.append(tid)

        sched_tasks   = [t for t in self.tasks if t.id not in self.unschedulable]
        sched_domains = {tid: d for tid, d in pruned.items()
                         if tid not in self.unschedulable}

        # Pass 2: DP
        dp        = DPScheduler(sched_tasks, sched_domains, self.profile)
        dp_result = dp.solve()
        assignment = {tid: slot for tid, slot in dp_result}
        for task in sched_tasks:
            if task.id in assignment:
                task.assigned_start = assignment[task.id]

        # Pass 3: Min-Conflicts repair
        unscheduled = [t for t in sched_tasks if t.assigned_start is None]
        if unscheduled:
            full = dict(assignment)
            for task in unscheduled:
                dom = sched_domains.get(task.id, set())
                full[task.id] = random.choice(list(dom)) if dom else 0
            mc = MinConflictsScheduler(sched_tasks, self.profile)
            mc.load_assignment(full)
            repaired = mc.solve()
            for task in unscheduled:
                if task.id in repaired:
                    task.assigned_start = repaired[task.id]

        # Pass 4: Build output
        blocks = []
        for task in sched_tasks:
            if task.assigned_start is None: continue
            s = task.assigned_start
            blocks.append(ScheduleBlock(
                task_id   = task.id,
                goal_id   = task.goal_id,
                title     = task.title,
                day       = DAY_NAMES[s // SLOTS_PER_DAY],
                start     = slot_to_time(s % SLOTS_PER_DAY),
                end       = slot_to_time((s + task.duration_slots) % SLOTS_PER_DAY),
                load      = task.tlx.load_class.value,
                weight    = round(compute_weight(task, s, self.profile, 0), 4),
                reasoning = reasoning_trace(task, s, self.profile, 0),
            ))
        blocks.sort(key=lambda b: (DAY_NAMES.index(b.day), b.start))
        return blocks
```

---

# 15. EVOLUTIONARY SCHEDULING ROADMAP (POST-v3)

Chronos currently builds static, forward-looking schedules based on user-provided constraints and agent estimations. To evolve from a predictive to an **adaptive** scheduler, the system requires feedback loops on actual user performance.

## 15.1 Task Completion Data Collection
Agent B currently estimates sub-task duration (`duration_hours`). To validate and tune this, we need *actual* duration data. We strictly avoid rigid "clock-in/clock-out" tracking to maintain low user friction.

Proposed Data Collection Mechanisms:
1.  **The Conversational Wrap-Up (Agent D):** At the end of the day or early next morning, Agent D prompts the user for a natural language review of the completed schedule: *"Did you actually finish 'X' in 2 hours, or did it take longer?"* Agent D parses the response to update `actual_duration` silently.
2.  **Overtime Block Dragging:** In `DayView`, let users pull the bottom edge of a running task block to extend it by 30 mins manually. This logs an immediate underestimate without typing numbers.

## 15.2 Velocity Multipliers
Compare Agent B estimates to `actual_duration`. If a user consistently takes 20% longer on `Domain=Academic` tasks, a multiplier (`velocity_academic = 1.2`) is applied to their profile.
-   When Agent B predicts a 2-hour academic task, the solver secretly provisions `2.4 hours` to ensure the schedule does not violently break when the user inevitably runs over.

---

## 16. MAILWELL.ME INTEGRATION

Mailwell is a zero-friction email journaling app: a daily prompt arrives in the user's inbox, they reply to journal, entries save automatically with mood tagging and voice transcription. No app install, no login required.

Chronos integrates with Mailwell as a **feedback loop** — Mailwell captures how the week *actually went*, Chronos uses that signal to re-plan next week more accurately. Together they close the gap between intention and execution.

```
Chronos plans the week
        ↓
User lives the week, journals daily in Mailwell
        ↓
Agent E reads journal entries every Sunday night (batch)
        ↓
Extracts: energy patterns, blockers, goal momentum,
          burnout signal, implicit constraints
        ↓
UserProfile.energy_matrix updated with personal signal
Chronos re-plans next week informed by reality
```

Without Mailwell, Chronos's energy model is purely circadian — the same Borbély curve for everyone. With Mailwell, it becomes **personal**: if a user consistently writes "felt exhausted Tuesday afternoons" or "best focus always after gym," those signals reshape their energy matrix over time.

### 16.1 Agent E — Journal Analysis Agent

**Role:** Weekly batch job that reads the user's Mailwell journal entries and extracts structured scheduling signals. Runs Sunday night before the weekly re-optimization pass.

**Model:** `gpt-4o-mini` — journal entries are short (~50–150 words each), the extraction task is straightforward classification and pattern recognition. Sonnet/Haiku are unnecessary here.

**Trigger:** Sunday 22:00 user-local time, automated batch job.

**Why gpt-4o-mini:** Cost is negligible — 7 entries × ~150 words = ~1,200 input tokens per week per user. At gpt-4o-mini pricing (~$0.00015/1K input tokens), this costs **~$0.0002/user/week = ~$0.0008/user/month**. Adds less than 0.3% to total per-user AI cost. This is effectively free even at scale.

**Input:**
```python
{
  "entries": [
    {
      "date": "2026-03-09",          # ISO date
      "text": str,                    # raw journal entry text
      "mood_tag": str | None,         # from Mailwell's own tagging
      "voice_transcribed": bool
    }
    # ... up to 7 entries (one per day)
  ],
  "current_goals": [
    {"id": "g1", "title": "Half Marathon", "domain": "Fitness"},
    {"id": "g2", "title": "iOS App", "domain": "Professional"},
    {"id": "g3", "title": "ML Paper", "domain": "Academic"}
  ]
}
```

**Output schema (Pydantic, validated before use):**
```python
class EnergyPattern(BaseModel):
    morning  : float = Field(ge=0.0, le=1.0)  # relative to circadian baseline
    afternoon: float = Field(ge=0.0, le=1.0)
    evening  : float = Field(ge=0.0, le=1.0)
    notes    : str   # plain English, shown in UI

class GoalMomentum(BaseModel):
    goal_id : str
    signal  : Literal["strong", "on_track", "stalled", "not_started"]
    evidence: str   # quoted or paraphrased from journal

class JournalSignals(BaseModel):
    energy_pattern       : EnergyPattern
    blockers             : list[str]         # recurring friction points
    goal_momentum        : list[GoalMomentum]
    burnout_signal       : float = Field(ge=0.0, le=1.0)
    mood_trend           : Literal["improving", "stable", "declining"]
    implicit_constraints : list[str]         # patterns not explicitly stated
    narrative_summary    : str               # 2-3 sentence plain English summary
    confidence           : float = Field(ge=0.0, le=1.0)
```

**Agent E system prompt:**
```python
AGENT_E_SYSTEM_PROMPT = """
You are a scheduling insight extractor. Given a week of journal 
entries and a user's active goals, extract structured signals 
that a scheduling system can act on.

Focus on:
- ENERGY: When did the user report feeling focused, sluggish, 
  energized, or drained? Map to morning/afternoon/evening.
- BLOCKERS: What kept recurring as friction? 
  (distractions, overruns, unexpected tasks)
- GOAL MOMENTUM: For each goal, did journal entries suggest 
  the user made progress, stalled, or avoided it?
- BURNOUT: Score 0.0–1.0. >0.7 means next week should cap 
  HIGH cognitive load tasks to prevent compounding exhaustion.
- IMPLICIT CONSTRAINTS: Patterns the user didn't explicitly 
  set as constraints but that clearly affect their schedule.
  e.g. "always mentions feeling better after lunch walk" → 
  implicit: protect 30min post-lunch.

Rules:
- Ground all observations in the journal text. Do not invent.
- If evidence is insufficient for a field, use confidence < 0.6.
- implicit_constraints must be actionable by a scheduler 
  (time of day, day of week, duration).
- narrative_summary is shown to the user — keep it warm and 
  specific, not generic.

Respond only in the JSON schema provided. No preamble.
"""
```

### 16.2 Data Model — JournalContext

After Agent E runs, its output is stored as a `JournalContext` object on the user's profile. This feeds into the next week's solver run.

```python
@dataclass
class JournalContext:
    week_ending          : date
    energy_pattern       : dict        # {"morning": 0.8, "afternoon": 0.4, "evening": 0.6}
    blockers             : list[str]
    goal_momentum        : dict        # {"g1": "strong", "g2": "stalled", "g3": "not_started"}
    burnout_signal       : float       # 0.0–1.0
    mood_trend           : str
    implicit_constraints : list[str]
    narrative_summary    : str
    confidence           : float
    applied              : bool = False  # True once merged into UserProfile
```

Add to `UserProfile`:
```python
@dataclass
class UserProfile:
    # ... existing fields unchanged ...
    journal_context      : JournalContext | None = None
    journal_lambda       : float = 0.5   # blend weight, see §16.3
```

### 16.3 Energy Matrix Blending

The core integration point. Instead of a pure circadian curve, the energy matrix becomes a **blend** of the Borbély model and the journal-derived energy pattern.

```python
def blend_energy_matrix(profile: UserProfile) -> list[float]:
    """
    Blend circadian baseline with journal-derived energy signal.
    λ controls how much to trust the journal vs the model.
    """
    if profile.journal_context is None or \
       profile.journal_context.confidence < 0.60:
        return profile.energy_matrix   # fall back to pure circadian

    jc = profile.journal_context
    λ  = profile.journal_lambda        # default 0.5, adapts over time

    JOURNAL_TO_SLOTS = {
        "morning"  : range(time_to_slot(6),  time_to_slot(12)),
        "afternoon": range(time_to_slot(12), time_to_slot(17)),
        "evening"  : range(time_to_slot(17), time_to_slot(22)),
    }

    blended = list(profile.energy_matrix)
    for period, slots in JOURNAL_TO_SLOTS.items():
        journal_energy = jc.energy_pattern.get(period, 0.5)
        for s in slots:
            circadian_energy = profile.energy_matrix[s]
            # Weighted blend: λ = trust journal, (1-λ) = trust circadian
            blended[s] = λ * journal_energy + (1 - λ) * circadian_energy
            blended[s] = max(0.0, min(1.0, blended[s]))

    return blended


def adapt_lambda(profile: UserProfile, weeks_of_data: int) -> float:
    """
    As more journal data accumulates, trust it more.
    Week 1: λ=0.3 (mostly circadian)
    Week 4: λ=0.5 (equal blend)
    Week 8+: λ=0.7 (mostly journal-derived)
    """
    return min(0.7, 0.3 + (weeks_of_data * 0.05))
```

### 16.4 Burnout Signal → Solver Cap

If `burnout_signal >= 0.7`, the solver applies a weekly cap on HIGH cognitive load tasks for that user:

```python
def apply_burnout_cap(tasks: list[Task],
                      burnout_signal: float) -> list[Task]:
    if burnout_signal < 0.7:
        return tasks

    high_tasks = [t for t in tasks
                  if t.tlx.load_class == CognitiveLoad.HIGH
                  and not t.is_anchor]

    daily_count   = {}
    weekly_count  = 0
    for task in high_tasks:
        day = task.assigned_start // SLOTS_PER_DAY if task.assigned_start else 0
        daily_count[day] = daily_count.get(day, 0) + 1
        weekly_count += 1
        if daily_count[day] > 3 or weekly_count > 12:
            task.tlx.effort      = min(task.tlx.effort, 0.4)
            task.tlx.frustration = min(task.tlx.frustration, 0.3)

    return tasks
```

### 16.5 Implicit Constraints → Agent C

Journal-derived implicit constraints are passed to Agent C exactly like user-typed NLC text — same pipeline, same confidence thresholding:

```python
def journal_constraints_to_nlc(jc: JournalContext,
                                anchor_tasks: list[Task],
                                profile: UserProfile) -> list[NaturalLanguageConstraint]:
    nlcs = []
    for raw_text in jc.implicit_constraints:
        parse_result = agent_c_parse(raw_text, anchor_tasks, profile)
        if parse_result.confidence >= 0.60:
            nlcs.append(parse_result)
    return nlcs
```

Example flow:
```
Journal entry: "Felt amazing after my lunchtime walk today,
                got so much done in the afternoon."

Agent E extracts implicit constraint:
  "User energy improves significantly after a midday walk"

Agent C parses:
  nlc_type: "energy_note"
  time_hint: "afternoon"
  interpretation: "Boost afternoon energy slots (13:00–17:00)
                   to reflect post-walk alertness pattern."
  confidence: 0.78

→ applied to energy_matrix for next week
→ shown in UI as: "✓ From your journal: afternoons better 
                     after a walk"
```

### 16.6 Mailwell API Integration

**Option A — Loose coupling (ship first):**
Mailwell exposes a read API. Chronos calls it Sunday night as a batch job. User connects their Mailwell account in Chronos settings via API key or OAuth.

```python
async def fetch_mailwell_entries(user_token: str,
                                  week_ending: date) -> list[dict]:
    """
    Fetch journal entries for the past 7 days from Mailwell API.
    Returns list of {date, text, mood_tag, voice_transcribed}.
    """
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://mailwell.me/api/entries",
            params={
                "week_ending": week_ending.isoformat(),
                "limit": 7
            },
            headers={"Authorization": f"Bearer {user_token}"}
        )
        response.raise_for_status()
        return response.json().get("entries", [])
```

**Option B — Deep coupling (later):**
Chronos becomes a feature inside Mailwell — Sunday's journal prompt explicitly asks "how did your goals go this week?" and the structured response feeds directly into Chronos's re-optimization. Shared auth, shared user identity.

Ship Option A first. It can be built in one afternoon once the Mailwell read API exists.

### 16.7 Full Sunday Batch Pipeline

```
Sunday 22:00 (user-local time)
        │
        ▼
fetch_mailwell_entries()
  → 7 journal entries for the week
        │
        ▼
Agent E (gpt-4o-mini)
  → JournalSignals (validated via Pydantic)
        │
        ├── confidence < 0.60?
        │   → skip journal blend, use pure circadian
        │   → notify user: "Not enough journal data this week"
        │
        ▼
blend_energy_matrix()
  → updated energy_matrix for next week
        │
        ▼
apply_burnout_cap() if burnout_signal >= 0.7
        │
        ▼
journal_constraints_to_nlc()
  → new NLCs from implicit patterns
  → routed through Agent C (same pipeline)
        │
        ▼
Weekly re-optimization (full solver run)
  → new ScheduleBlock[] for next week
        │
        ▼
Sunday nudge notification to user:
  "Your week is ready. Here's what Chronos learned
   from your journal this week: [narrative_summary]"
```

### 16.8 XAI — Surfacing Journal Influence

Whenever a journal signal influenced a scheduling decision, the XAI trace notes it explicitly:

```
Standard trace:
"Peak energy (85%) — ideal for high-demand work · deadline approaching"

Journal-influenced trace:
"Peak energy (85%) — ideal for high-demand work · deadline approaching
 · boosted by journal: you focus better after your lunchtime walk"

Burnout-influenced trace:
"Moderate task load this week · burnout signal detected (0.74) —
 capping intense sessions to help you recover"
```

This keeps the energy model transparent — users can see when their journal changed their schedule, which builds trust in both products.

### 16.9 Cost Summary

```
Agent E (gpt-4o-mini) per user per week:
  Input:  ~1,200 tokens (7 entries × ~150 words + goal context)
  Output: ~400 tokens (JournalSignals JSON)
  Cost:   ~$0.00018 + ~$0.00024 = ~$0.00042/week

Per user per month:          ~$0.0017
As % of total Chronos cost:  ~0.46%  (base cost ~$0.37/month)

At 1,000 active users:       ~$1.70/month incremental
At 10,000 active users:      ~$17.00/month incremental
```

The Mailwell integration is economically negligible — it adds meaningful personalization at essentially zero marginal cost.

---

*End of Chronos TRD v3.0*