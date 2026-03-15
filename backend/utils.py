SLOT_MINUTES = 15
SLOTS_PER_DAY = 96     # 24 * 4
WEEK_SLOTS = 672       # 96 * 7

DAY_INDEX = {
    "Monday": 0,
    "Tuesday": 1,
    "Wednesday": 2,
    "Thursday": 3,
    "Friday": 4,
    "Saturday": 5,
    "Sunday": 6
}

def time_to_slot(time_input) -> int:
    """Converts HH:MM string or float hour to an absolute slot index for that day (0-95)."""
    if isinstance(time_input, str) and ":" in time_input:
        h, m = map(int, time_input.split(":"))
        return (h * 60 + m) // SLOT_MINUTES
    else:
        # If float/int was passed, assume it's an hour (e.g. 9.5 for 09:30)
        return int(float(time_input) * 60) // SLOT_MINUTES

def slot_to_time(slot: int) -> str:
    """Converts a daily slot index (0-95) back to HH:MM."""
    total_minutes = (slot % SLOTS_PER_DAY) * SLOT_MINUTES
    h = total_minutes // 60
    m = total_minutes % 60
    return f"{h:02d}:{m:02d}"
