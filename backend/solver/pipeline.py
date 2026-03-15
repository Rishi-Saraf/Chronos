from typing import List
from backend.models.task import Task
from backend.models.profile import UserProfile
from backend.models.schedule import ScheduleBlock
from backend.solver.csp import CSPScheduler
from backend.solver.dp import schedule_tasks_dp, compute_weight
from backend.solver.min_conflicts import MinConflictsScheduler
from backend.utils import SLOTS_PER_DAY, WEEK_SLOTS, slot_to_time

DAY_NAMES = [
    "Monday", "Tuesday", "Wednesday",
    "Thursday", "Friday", "Saturday", "Sunday"
]

def reasoning_trace(
    task        : Task,
    slot        : int,
    profile     : UserProfile,
    current_slot: int = 0,
) -> str:
    energy = profile.energy_at(slot)
    demand = task.tlx.composite
    match  = 1.0 - abs(energy - demand)
    day    = DAY_NAMES[slot // SLOTS_PER_DAY]
    time   = slot_to_time(slot % SLOTS_PER_DAY)
    w      = compute_weight(task, slot, profile, current_slot)

    parts = []
    if match > 0.75:
        parts.append(
            f"energy ({energy:.0%}) matches demand ({demand:.0%})"
        )
    elif energy >= 0.7:
        parts.append(f"peak energy window ({energy:.0%})")
    else:
        parts.append(f"lower-energy slot ({energy:.0%})")

    days_left = max(
        1, (task.deadline_slot - current_slot) * 15 // (60 * 24)
    )
    if days_left <= 1:
        parts.append("deadline today — urgent")
    elif days_left <= 3:
        parts.append(f"deadline in {days_left}d")
    elif days_left <= 7:
        parts.append(f"deadline this week ({days_left}d)")

    if task.dependencies:
        parts.append("dependencies resolved")
    if task.tlx.load_class.value == "high":
        parts.append("deep work → focus peak")

    return f"{day} {time} | {'; '.join(parts)} | W={w:.3f}"

def feasibility_check(
    tasks  : List[Task],
    profile: UserProfile,
) -> dict:
    sleep_slots  = sum(
        1 for s in range(WEEK_SLOTS)
        if profile.energy_at(s) == 0.0
    )
    anchor_slots = sum(
        t.duration_slots for t in tasks if t.is_anchor
    )
    blocked  = len(profile.blocked_slots)
    available = WEEK_SLOTS - sleep_slots - anchor_slots - blocked
    required  = sum(
        t.duration_slots for t in tasks if not t.is_anchor
    )
    return {
        "available_slots": available,
        "required_slots" : required,
        "feasible"       : required <= available,
        "slack_slots"    : available - required,
    }

class ChronosScheduler:
    def __init__(self, tasks: List[Task], profile: UserProfile):
        self.tasks   = tasks
        self.profile = profile
        self.unschedulable: List[str] = []

    def run(self) -> List[ScheduleBlock]:
        # Pre-check feasibility
        fc = feasibility_check(self.tasks, self.profile)
        if not fc["feasible"]:
            raise ValueError(
                f"Overloaded: need {fc['required_slots']} slots, "
                f"only {fc['available_slots']} available. "
                f"Reduce goal scope or extend deadlines."
            )

        # Pass 1: AC-3
        csp = CSPScheduler(self.tasks, self.profile)
        csp.ac3()

        for tid, domain in csp.domains.items():
            task = next(
                (t for t in self.tasks if t.id == tid), None
            )
            if task and not task.is_anchor and not domain:
                self.unschedulable.append(tid)
                print(f"[Solver] Unschedulable: {tid}")

        schedulable = [
            t for t in self.tasks
            if t.id not in self.unschedulable
        ]
        pruned = {
            tid: d for tid, d in csp.domains.items()
            if tid not in self.unschedulable
        }

        # Pass 2: DP
        scheduled = schedule_tasks_dp(
            schedulable, pruned, self.profile
        )

        # Pass 3: Min-Conflicts repair for unplaced tasks
        unplaced = [t for t in schedulable
                    if t.assigned_start is None]
        if unplaced:
            from backend.solver.min_conflicts import (
                MinConflictsScheduler
            )
            mc = MinConflictsScheduler(scheduled, self.profile)
            scheduled = mc.repair()

        # Pass 4: Build output
        blocks = []
        for t in scheduled:
            if t.assigned_start is None:
                continue
            if t.duration_slots == 0:
                print(f"[Solver] Skipping zero-duration: {t.id}")
                continue

            blocks.append(ScheduleBlock(
                task_id  = t.id,
                goal_id  = t.goal_id,
                title    = t.title,
                day      = DAY_NAMES[
                    t.assigned_start // SLOTS_PER_DAY
                ],
                start    = slot_to_time(
                    t.assigned_start % SLOTS_PER_DAY
                ),
                end      = slot_to_time(
                    (t.assigned_start + t.duration_slots)
                    % SLOTS_PER_DAY
                ),
                load     = t.tlx.load_class.value,
                weight   = round(
                    compute_weight(
                        t, t.assigned_start, self.profile
                    ), 3
                ),
                reasoning = reasoning_trace(
                    t, t.assigned_start, self.profile
                ),
            ))

        blocks.sort(key=lambda b: (
            DAY_NAMES.index(b.day), b.start
        ))
        return blocks

def generate_schedule(
    tasks  : List[Task],
    profile: UserProfile,
) -> List[ScheduleBlock]:
    return ChronosScheduler(tasks, profile).run()
