from pydantic import BaseModel, Field
from typing import List, Optional
from backend.models.task import Goal, Task, AnchorTask
from backend.models.profile import UserProfile
from backend.models.nlc import NaturalLanguageConstraint

class ScheduleBlock(BaseModel):
    task_id: str
    goal_id: str
    title: str
    day: str
    start: str
    end: str
    load: str        # "high" | "medium" | "low"
    weight: float
    reasoning: str   # XAI trace deriving from W(i,s)

class ScheduleGenerationRequest(BaseModel):
    goals: List[Goal]
    constraints: List[NaturalLanguageConstraint]
    profile: UserProfile
    anchors: List[AnchorTask] = Field(default_factory=list)
