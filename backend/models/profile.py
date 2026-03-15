from pydantic import BaseModel, Field
from typing import List, Dict, Optional
from enum import Enum

# Using standard 96 slots per day (15 min intervals), meaning peak/blocks are 0-671 for the week.
SLOTS_PER_DAY = 96

class UserProfile(BaseModel):
    sleep_start: int
    sleep_end: int
    peak_slots: List[int] = Field(default_factory=list)
    blocked_slots: List[int] = Field(default_factory=list)
    nlc_blocked_slots: List[int] = Field(default_factory=list)
    nlc_soft_penalty_slots: Dict[int, float] = Field(default_factory=dict)
    natural_language_constraints: list = Field(default_factory=list)
    energy_matrix: List[float] = Field(default_factory=list)

    def __init__(self, **data):
        super().__init__(**data)
        if not self.energy_matrix:
            self.energy_matrix = self._build_circadian_curve()

    @property
    def all_blocked_slots(self) -> set:
        return set(self.blocked_slots) | set(self.nlc_blocked_slots)

    def energy_at(self, abs_slot: int) -> float:
        base = self.energy_matrix[abs_slot % SLOTS_PER_DAY]
        penalty = self.nlc_soft_penalty_slots.get(abs_slot, 0.0)
        return max(0.0, base - penalty)

    def _build_circadian_curve(self) -> List[float]:
        import math
        from backend.utils import SLOT_MINUTES, SLOTS_PER_DAY
        curve = []
        wake_hour = self.sleep_end * SLOT_MINUTES / 60.0
        for slot in range(SLOTS_PER_DAY):
            hour = slot * SLOT_MINUTES / 60.0
            # Process C (circadian oscillator)
            C = 0.5 + 0.5 * math.sin(2 * math.pi * (hour - 4.0) / 24)
            # Process S (sleep pressure)
            hours_awake = (hour - wake_hour) % 24
            S = min(0.4, hours_awake * 0.02)
            # Post-lunch dip (1pm–3pm)
            L = 0.15 * math.sin(math.pi * (hour - 13) / 2) if 13 <= hour <= 15 else 0.0
            # Sleep window check
            in_sleep = (slot >= self.sleep_start or slot < self.sleep_end) \
                       if self.sleep_start > self.sleep_end \
                       else (self.sleep_start <= slot < self.sleep_end)
            
            energy = 0.0 if in_sleep else max(0.0, min(1.0, C - S - L))
            curve.append(round(energy, 4))
        return curve

def apply_nlc_to_profile(nlc, profile: UserProfile) -> None:
    from backend.utils import SLOTS_PER_DAY

    if nlc.nlc_type in ("hard_block", "recurring_cost"):
        profile.nlc_blocked_slots.extend(nlc.resolved_slots)
        profile.nlc_blocked_slots = sorted(list(set(profile.nlc_blocked_slots)))
        
    elif nlc.nlc_type == "soft_preference":
        for slot in nlc.resolved_slots:
            existing = profile.nlc_soft_penalty_slots.get(slot, 0.0)
            profile.nlc_soft_penalty_slots[slot] = min(0.5, existing + nlc.penalty_weight)
            
    elif nlc.nlc_type == "energy_note":
        for slot in nlc.resolved_slots:
            day_slot = slot % SLOTS_PER_DAY
            profile.energy_matrix[day_slot] = max(0.0, profile.energy_matrix[day_slot] - 0.2)
            
    profile.natural_language_constraints.append(nlc)
