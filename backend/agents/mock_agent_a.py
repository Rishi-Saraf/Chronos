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

def extract_schedule_from_image(image_path: str = None, **kwargs) -> list[dict]:
    """Mock replacement — returns hardcoded anchors, no API call."""
    return MOCK_ANCHOR_TASKS
