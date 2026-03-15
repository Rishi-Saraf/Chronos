from enum import Enum
from pydantic import BaseModel, Field, model_validator
from typing import List, Optional, Annotated, Literal

class Domain(str, Enum):
    ACADEMIC = "Academic"
    PROFESSIONAL = "Professional"
    FITNESS = "Fitness"
    PERSONAL = "Personal"

class CognitiveLoad(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class NASATLXScore(BaseModel):
    mental_demand: float = 0.5
    physical_demand: float = 0.1
    temporal_demand: float = 0.5
    effort: float = 0.5
    frustration: float = 0.3

    _W = {
        "mental_demand": 0.26, "physical_demand": 0.10,
        "temporal_demand": 0.22, "effort": 0.22, "frustration": 0.20
    }

    @property
    def composite(self) -> float:
        return sum(self._W[k] * getattr(self, k) for k in self._W)

    @property
    def load_class(self) -> CognitiveLoad:
        c = self.composite
        if c >= 0.6: return CognitiveLoad.HIGH
        if c >= 0.35: return CognitiveLoad.MEDIUM
        return CognitiveLoad.LOW

class CognitiveLoadHint(BaseModel):
    mental      : float = Field(ge=0.0, le=1.0)
    physical    : float = Field(ge=0.0, le=1.0)
    temporal    : float = Field(ge=0.0, le=1.0)
    effort      : float = Field(ge=0.0, le=1.0)
    frustration : float = Field(ge=0.0, le=1.0)

class Task(BaseModel):
    id: str
    title: str
    goal_id: str
    goal_domain: Domain
    tlx: NASATLXScore = Field(default_factory=NASATLXScore)
    duration_slots: int
    deadline_slot: int
    priority: float
    flexibility: float = 0.8
    dependencies: List[str] = Field(default_factory=list)
    is_anchor: bool = False
    assigned_start: Optional[int] = None

    @property
    def assigned_end(self) -> Optional[int]:
        if self.assigned_start is None:
             return None
        return self.assigned_start + self.duration_slots


class AnchorTask(Task):
    is_anchor: bool = True

class SubTaskSchema(BaseModel):
    id                     : str
    title                  : str
    duration_hours         : float = Field(ge=0.25, le=4.0)
    deadline_days_from_now : int   = Field(ge=1)
    priority_within_goal   : float = Field(ge=0.0, le=1.0)
    flexibility            : float = Field(ge=0.0, le=1.0)
    dependencies           : list[str]
    cognitive_load_hint    : CognitiveLoadHint
    week_number            : int  = Field(ge=1)
    is_goal_event          : bool = Field(default=False)

    @model_validator(mode="after")
    def reject_if_goal_event(self) -> "SubTaskSchema":
        if self.is_goal_event:
            raise ValueError(
                f"Task '{self.title}' is the culminating event "
                f"(is_goal_event=True). Remove it - it is a "
                f"deadline, not a schedulable task."
            )
        return self

    @model_validator(mode="after")
    def reject_summary_titles(self) -> "SubTaskSchema":
        patterns = [
            " runs)", " sessions)", "week 1 training",
            "week 2 training", "week 3 training",
            "week 4 training", "3x ", "4x ", "5x ",
        ]
        tl = self.title.lower()
        for p in patterns:
            if p in tl:
                raise ValueError(
                    f"Title '{self.title}' looks like a summary "
                    f"of multiple sessions. Split into individual "
                    f"atomic tasks - one task per session per day."
                )
        return self

class GoalDecompositionSchema(BaseModel):
    goal_id    : str
    goal_type  : Literal["training_plan", "project",
                          "habit", "event_prep"]
    total_weeks: int
    sub_tasks  : list[SubTaskSchema]

    @model_validator(mode="after")
    def validate_dependency_refs(self) -> "GoalDecompositionSchema":
        ids = {t.id for t in self.sub_tasks}
        for t in self.sub_tasks:
            for dep in t.dependencies:
                if dep not in ids:
                    raise ValueError(
                        f"Task '{t.id}' refs unknown dep '{dep}'"
                    )
        return self

    @model_validator(mode="after")
    def deadlines_span_weeks(self) -> "GoalDecompositionSchema":
        if (self.goal_type == "training_plan"
                and len(self.sub_tasks) > 3):
            if max(t.deadline_days_from_now
                   for t in self.sub_tasks) <= 7:
                raise ValueError(
                    "All tasks collapsed into week 1 for a "
                    "training_plan. Spread deadlines across "
                    f"all {self.total_weeks} weeks."
                )
        return self

class Goal(BaseModel):
    id: Optional[str] = None
    raw_text: str
    domain: Domain
    deadline_days: Optional[int] = 14
    priority: float
    goal_type: Optional[Literal["training_plan", "project", "habit", "event_prep"]] = None
    total_weeks: Optional[int] = None
    constraints_summary: Optional[str] = ""
    sub_tasks: List[SubTaskSchema] = Field(default_factory=list)
