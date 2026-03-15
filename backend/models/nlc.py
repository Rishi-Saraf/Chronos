from pydantic import BaseModel, Field
from typing import Literal, Optional, List

class NLCParseResult(BaseModel):
    nlc_type: Literal["hard_block", "soft_preference", "energy_note", "recurring_cost"]
    duration_minutes: int = Field(ge=0, le=480)
    recurrence: Literal["daily", "weekdays", "weekends", "once", "custom"]
    time_hint: Literal["morning", "afternoon", "evening", "morning_and_evening", "unspecified"]
    paired_with: Optional[str] = None
    confidence: float = Field(ge=0.0, le=1.0)
    interpretation: str  # plain English, shown directly to user in UI

class NaturalLanguageConstraint(BaseModel):
    id: Optional[str] = None
    raw_text: Optional[str] = None
    nlc_type: Literal["hard_block", "soft_preference", "energy_note", "recurring_cost"]
    duration_minutes: int
    recurrence: Literal["daily", "weekdays", "weekends", "once", "custom"]
    time_hint: Literal["morning", "afternoon", "evening", "morning_and_evening", "unspecified"]
    paired_with: Optional[str] = None
    confidence: float
    interpretation: str
    resolved_slots: List[int] = Field(default_factory=list)
    penalty_weight: float = 0.0
    requires_confirmation: bool = True

def _resolve_time_hint_to_slots(time_hint: str, recurrence: str, duration_minutes: int, profile) -> List[int]:
    from backend.utils import time_to_slot, SLOTS_PER_DAY

    TIME_HINT_MAP = {
        "morning": (time_to_slot("06:00"), time_to_slot("12:00")),
        "afternoon": (time_to_slot("12:00"), time_to_slot("17:00")),
        "evening": (time_to_slot("17:00"), time_to_slot("23:00")),
        "morning_and_evening": None,
        "unspecified": (0, SLOTS_PER_DAY),
    }
    RECURRENCE_DAYS = {
        "daily": list(range(7)),
        "weekdays": [0, 1, 2, 3, 4],
        "weekends": [5, 6],
        "once": [0],
    }
    days = RECURRENCE_DAYS.get(recurrence, list(range(7)))
    slots = []
    dur = duration_minutes // 15  # SLOT_MINUTES = 15
    
    if time_hint == "morning_and_evening":
        for hint in ["morning", "evening"]:
            s, e = TIME_HINT_MAP[hint]
            for day in days:
                base = day * SLOTS_PER_DAY
                slots.extend(range(base + s, base + s + dur))
    else:
        s, e = TIME_HINT_MAP.get(time_hint, (0, SLOTS_PER_DAY))
        for day in days:
            base = day * SLOTS_PER_DAY
            slots.extend(range(base + s, base + s + dur))
    return slots

def resolve_nlc_slots(nlc: NaturalLanguageConstraint, anchor_tasks: list, profile) -> List[int]:
    from backend.utils import WEEK_SLOTS
    
    slots = []
    dur = nlc.duration_minutes // 15
    
    if nlc.nlc_type == "recurring_cost" and nlc.paired_with:
        anchors = [t for t in anchor_tasks if nlc.paired_with.lower() in t.title.lower()]
        for anchor in anchors:
            if "morning" in nlc.time_hint or "morning_and_evening" in nlc.time_hint:
                start = max(0, anchor.assigned_start - dur)
                slots.extend(range(start, anchor.assigned_start))
            if "evening" in nlc.time_hint or "morning_and_evening" in nlc.time_hint:
                end = min(WEEK_SLOTS, anchor.assigned_end + dur)
                slots.extend(range(anchor.assigned_end, end))
    elif nlc.nlc_type == "hard_block":
        slots = _resolve_time_hint_to_slots(nlc.time_hint, nlc.recurrence, nlc.duration_minutes, profile)
        
    return sorted(list(set(slots)))
