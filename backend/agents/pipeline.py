import os

USE_MOCK_VISION = True

if USE_MOCK_VISION:
    from backend.agents.mock_agent_a import extract_schedule_from_image
else:
    from backend.agents.agent_a import extract_schedule_from_image

def to_anchor_task(event_dict: dict) -> dict:
    from backend.utils import DAY_INDEX, time_to_slot, SLOTS_PER_DAY
    from backend.models.task import AnchorTask, NASATLXScore

    day_offset = DAY_INDEX.get(event_dict['day'], 0) * SLOTS_PER_DAY
    start_slot = day_offset + time_to_slot(event_dict['start_time'])
    end_slot = day_offset + time_to_slot(event_dict['end_time'])
    
    return AnchorTask(
        id=f"anchor_{event_dict['title'].lower().replace(' ', '_')}_{event_dict['day']}",
        title=event_dict['title'],
        goal_id="existing_schedule",
        goal_domain=event_dict['domain'],
        tlx=NASATLXScore(mental_demand=0.1, physical_demand=0.1, temporal_demand=0.1, effort=0.1, frustration=0.1),
        duration_slots=end_slot - start_slot,
        deadline_slot=end_slot,
        priority=1.0,
        flexibility=0.0,
        is_anchor=True,
        assigned_start=start_slot,
    ).model_dump()
