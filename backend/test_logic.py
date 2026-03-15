import sys
import os

# Ensure backend modules can be imported
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.agents.pipeline import to_anchor_task
from backend.agents.mock_agent_a import MOCK_ANCHOR_TASKS
from backend.models.profile import UserProfile, apply_nlc_to_profile
from backend.models.nlc import NaturalLanguageConstraint, resolve_nlc_slots

def main():
    print("Testing Anchor Conversion...")
    mock_event = MOCK_ANCHOR_TASKS[0]
    print(f"Raw: {mock_event}")
    anchor = to_anchor_task(mock_event)
    print(f"Mapped Anchor: {anchor}")

    print("\nTesting NLC Logic...")
    profile = UserProfile(sleep_start=92, sleep_end=28) # 11pm - 7am
    
    # 2-hour hard block on Monday evenings
    nlc = NaturalLanguageConstraint(
        id="test_nlc_1",
        raw_text="No meetings on Monday evenings",
        nlc_type="hard_block",
        duration_minutes=120,
        recurrence="once",
        time_hint="evening",
        confidence=0.9,
        interpretation="Block Monday evenings."
    )
    
    # Resolve
    resolved = resolve_nlc_slots(nlc, [anchor], profile)
    print(f"Resolved Slots (Monday evening block): {resolved}")
    nlc.resolved_slots = resolved
    
    # Apply
    apply_nlc_to_profile(nlc, profile)
    print(f"Profile blocked slots: {profile.nlc_blocked_slots}")

if __name__ == "__main__":
    main()
