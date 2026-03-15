import sys
import os

# Add the project root to sys.path
sys.path.append(os.getcwd())

from backend.models.task import Task, Domain, NASATLXScore
from backend.models.profile import UserProfile
from backend.solver.pipeline import ChronosScheduler
from backend.utils import time_to_slot

def test_no_overlap_with_anchor():
    print("Running test_no_overlap_with_anchor...")
    # Anchor: College Mon 09:00–13:00 = slots 36–52
    college = Task(
        id="anchor_college", title="College",
        goal_id="existing_schedule",
        goal_domain=Domain.ACADEMIC,
        tlx=NASATLXScore(),
        duration_slots=16,   # 4 hours × 4 slots/hr
        deadline_slot=52,
        priority=1.0,
        flexibility=0.0,
        is_anchor=True,
        assigned_start=36,   # Monday 09:00
    )
    run_task = Task(
        id="g1_t1", title="Morning run",
        goal_id="g1",
        goal_domain=Domain.FITNESS,
        tlx=NASATLXScore(physical_demand=0.8),
        duration_slots=8,    # 2 hours
        deadline_slot=96,
        priority=0.8,
        flexibility=0.7,
        is_anchor=False,
        assigned_start=None,
    )
    profile = UserProfile(sleep_start=88, sleep_end=28)
    
    # Run solver
    scheduler = ChronosScheduler([college, run_task], profile)
    blocks = scheduler.run()

    assigned = {b.task_id: b for b in blocks}
    if "g1_t1" not in assigned:
        print("FAIL: run task was not scheduled")
        sys.exit(1)

    # Get the slot index of the run task
    run_block  = assigned["g1_t1"]
    
    # Calculate run_start
    h, m = map(int, run_block.start.split(":"))
    run_start = time_to_slot(h + m / 60)
    
    run_end    = run_start + run_task.duration_slots
    anchor_slots = set(range(36, 52))  # College slots

    overlap = set(range(run_start, run_end)) & anchor_slots
    if overlap:
        print(f"FAIL: Run task overlaps with College anchor at slots {overlap}.")
        print(f"Run placed at slot {run_start} ({run_block.start}–{run_block.end})")
        sys.exit(1)
        
    print("SUCCESS: No overlap detected.")

if __name__ == "__main__":
    test_no_overlap_with_anchor()
