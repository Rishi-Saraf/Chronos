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
            "deadline_days": 14,
            "sub_tasks": [
                {
                    "id": "t1",
                    "title": "Easy Run",
                    "duration_hours": 1.0,
                    "deadline_days_from_now": 7,
                    "priority_within_goal": 0.5,
                    "flexibility": 0.8,
                    "dependencies": [],
                    "mental_effort": 0.2,
                    "physical_effort": 0.7
                }
            ]
        }
    ],
    "constraints": [
        {
            "id": "nlc_123",
            "raw_text": "1 hr gym daily",
            "nlc_type": "hard_block",
            "duration_minutes": 60,
            "recurrence": "daily",
            "time_hint": "morning",
            "confidence": 0.95,
            "interpretation": "Block 1hr in the morning for gym daily"
        }
    ],
    "profile": {
        "sleep_start": 92,
        "sleep_end": 28,
        "peak_slots": [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47],
        "blocked_slots": [],
        "nlc_blocked_slots": [],
        "nlc_soft_penalty_slots": {}
    },
    "anchors": []
}

resp = requests.post(URL, json=payload)
print(f"Status Code: {resp.status_code}")
if resp.status_code == 422:
    print(json.dumps(resp.json(), indent=2))
else:
    print(resp.text)
