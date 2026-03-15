import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.models.task import Goal, Task, NASATLXScore, Domain, AnchorTask
from backend.models.profile import UserProfile, apply_nlc_to_profile
from backend.models.nlc import NaturalLanguageConstraint, resolve_nlc_slots
from backend.solver.pipeline import generate_schedule
from backend.utils import SLOTS_PER_DAY

def main():
    print("--- CHRONOS SOLVER E2E TEST ---")
    
    # 1. Setup Profile (11pm - 7am sleep)
    profile = UserProfile(sleep_start=92, sleep_end=28)
    
    # 2. Setup Tasks
    tasks = []
    
    # Anchor Task: Monday 9am - 1pm
    tasks.append(AnchorTask(
        id="anchor_college_Mon",
        title="College",
        goal_id="existing",
        goal_domain=Domain.ACADEMIC,
        duration_slots=16, # 4 hours
        deadline_slot=96,
        priority=1.0,
        assigned_start=36 # 9am
    ))
    
    # Decomposed Goal Task: Run 8km (needs 1.5 hours)
    tasks.append(Task(
        id="g1_t1",
        title="Half Marathon Run (8km)",
        goal_id="goal_1",
        goal_domain=Domain.FITNESS,
        tlx=NASATLXScore(mental_demand=0.2, physical_demand=0.9, temporal_demand=0.5, effort=0.8, frustration=0.5),
        duration_slots=6, # 1.5 hours
        deadline_slot=SLOTS_PER_DAY * 7, # End of week
        priority=0.9,
        flexibility=0.6,
        dependencies=["anchor_college_Mon"] # Let's say it must be after college
    ))
    
    # 3. Add NLC: "Prefer not to work Monday Evening"
    nlc = NaturalLanguageConstraint(
        id="nlc_1",
        raw_text="Prefer free time Monday evening",
        nlc_type="soft_preference",
        duration_minutes=120,
        recurrence="once",
        time_hint="evening",
        confidence=0.95,
        interpretation="Avoid Monday evening (5pm-7pm)",
        penalty_weight=0.4
    )
    nlc.resolved_slots = resolve_nlc_slots(nlc, tasks, profile)
    apply_nlc_to_profile(nlc, profile)
    
    print(f"Tasks to schedule: {[t.title for t in tasks]}")
    print(f"Profile blocked slots count: {len(profile.all_blocked_slots)}")
    
    # 4. Run Solver
    print("\nRunning Solver Pipeline...")
    schedule = generate_schedule(tasks, profile)
    
    print("\n--- RESULTING SCHEDULE ---")
    for block in sorted(schedule, key=lambda b: b.day):
        print(f"[{block.day}] {block.start}-{block.end} | {block.title}")
        print(f"  Load: {block.load} | Weight: {block.weight}")
        print(f"  Reasoning: {block.reasoning}")
        print("-" * 20)

if __name__ == "__main__":
    main()
