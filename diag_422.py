import requests
import json

URL = "http://localhost:8000/api/generate-schedule"

# Mock payload based on frontend logic
payload = {
    "goals": [
        {
            "id": "g1",
            "raw_text": "Run a half marathon in 8 weeks",
            "domain": "Fitness",
            "priority": 0.8,
            "deadline_days": 56,
            "goal_type": "training_plan",
            "total_weeks": 8,
            "sub_tasks": [
                {
                    "id": "g1_t1",
                    "title": "Research half-marathon training plans",
                    "duration_hours": 1.0,
                    "deadline_days_from_now": 1,
                    "priority_within_goal": 0.9,
                    "flexibility": 0.3,
                    "dependencies": [],
                    "week_number": 1,
                    "is_goal_event": False,
                    "cognitive_load_hint": {
                        "mental": 0.6, "physical": 0.0,
                        "temporal": 0.4, "effort": 0.5,
                        "frustration": 0.3
                    }
                },
                {
                    "id": "g1_t2",
                    "title": "Easy run - 30 minutes",
                    "duration_hours": 0.5,
                    "deadline_days_from_now": 3,
                    "priority_within_goal": 0.7,
                    "flexibility": 0.7,
                    "dependencies": ["g1_t1"],
                    "week_number": 1,
                    "is_goal_event": False,
                    "cognitive_load_hint": {
                        "mental": 0.1, "physical": 0.4,
                        "temporal": 0.3, "effort": 0.3,
                        "frustration": 0.1
                    }
                },
                {
                    "id": "g1_t3",
                    "title": "Tempo run - 5km",
                    "duration_hours": 0.75,
                    "deadline_days_from_now": 5,
                    "priority_within_goal": 0.8,
                    "flexibility": 0.6,
                    "dependencies": ["g1_t1"],
                    "week_number": 1,
                    "is_goal_event": False,
                    "cognitive_load_hint": {
                        "mental": 0.2, "physical": 0.7,
                        "temporal": 0.6, "effort": 0.6,
                        "frustration": 0.2
                    }
                }
            ]
        }
    ],
    "constraints": [
        {
            "id": "nlc_1",
            "raw_text": "1 hour commute to college each side",
            "nlc_type": "recurring_cost",
            "duration_minutes": 60,
            "recurrence": "weekdays",
            "time_hint": "morning_and_evening",
            "paired_with": "College",
            "confidence": 0.91,
            "interpretation": "Block 1hr before and after college on weekdays",
            "resolved_slots": [],
            "penalty_weight": 0.0
        }
    ],
    "profile": {
        "sleep_start": 92,
        "sleep_end": 28,
        "peak_slots": [36,37,38,39,40,41,42,43,44,45,46,47],
        "blocked_slots": [],
        "nlc_blocked_slots": [],
        "nlc_soft_penalty_slots": {}
    },
    "anchors": [
        {
            "title": "College",
            "day": "Monday",
            "start_time": "09:00",
            "end_time": "13:00",
            "domain": "Academic",
            "is_recurring": True,
            "confidence": 0.95
        }
    ]
}

resp = requests.post(URL, json=payload)
print(f"Status Code: {resp.status_code}")
if resp.status_code == 422:
    print(json.dumps(resp.json(), indent=2))
else:
    print(resp.text)
