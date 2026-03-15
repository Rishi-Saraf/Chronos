from pydantic import BaseModel
from typing import Literal, Dict, Any, Optional

class ChatAction(BaseModel):
    intent: Literal[
        "reschedule_task", 
        "block_time", 
        "add_task", 
        "remove_task", 
        "change_priority", 
        "soft_preference", 
        "new_constraint", 
        "query"
    ]
    parameters: Dict[str, Any]
    response: str # The text response to show the user
