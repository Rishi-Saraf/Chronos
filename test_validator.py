from backend.models.task import SubTaskSchema, CognitiveLoadHint
from pydantic import ValidationError

def test_validator():
    hint = CognitiveLoadHint(mental=0.5, physical=0.1, temporal=0.5, effort=0.5, frustration=0.3)
    
    valid_task = {
        "id": "t1",
        "title": "Solve 3 medium Codeforces problems",
        "duration_hours": 2.0,
        "deadline_days_from_now": 2,
        "priority_within_goal": 0.8,
        "flexibility": 0.5,
        "dependencies": [],
        "cognitive_load_hint": hint,
        "week_number": 1,
        "is_goal_event": False
    }
    
    summary_task = valid_task.copy()
    summary_task["title"] = "Complete Week 1 Training (3 runs)"
    
    print("Testing valid task...")
    try:
        SubTaskSchema(**valid_task)
        print("PASS: Valid task accepted.")
    except ValidationError as e:
        print(f"FAIL: Valid task rejected: {e}")

    print("\nTesting summary task...")
    try:
        SubTaskSchema(**summary_task)
        print("FAIL: Summary task accepted.")
    except ValidationError as e:
        print(f"PASS: Summary task rejected as expected: {e}")

if __name__ == "__main__":
    test_validator()
