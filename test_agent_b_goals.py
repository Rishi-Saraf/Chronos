import requests

URL = "http://localhost:8000/api/onboard/goals"

goals = [
    {"title": "Run a half marathon in 8 weeks", "domain": "Fitness", "priority": 0.8},
    {"title": "Do DSA next week", "domain": "Professional", "priority": 0.8}
]

for g in goals:
    print(f"Testing goal: {g['title']}")
    payload = {
        "raw_text": g["title"],
        "domain": g["domain"],
        "priority": g["priority"],
        "deadline_days": 14,
        "constraints_summary": ""
    }
    try:
        resp = requests.post(URL, json=payload, timeout=60)
        print(f"Status: {resp.status_code}")
        if resp.status_code == 200:
            print(f"Success! Found {len(resp.json()['decomposition']['sub_tasks'])} tasks.")
        else:
            print(f"Error: {resp.text}")
    except Exception as e:
        print(f"Exception: {e}")
