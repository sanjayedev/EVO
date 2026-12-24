from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(default="", max_length=60)
    level: Literal["", "School", "College", "Independent learner", "Exam preparation"] = ""
    goal: str = Field(default="", max_length=240)
    subjects: str = Field(default="", max_length=240)
    language: str = Field(default="", max_length=40)
    pace: str = Field(default="", max_length=40)
    style: str = Field(default="", max_length=40)

class TaskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=180)

class TaskUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    done: bool

class Task(TaskCreate):
    id: UUID
    done: bool = False

class Overview(BaseModel):
    profile: Profile
    tasks: list[Task]
    completed: int
    pending: int
    next_task: Task | None

class StudyPlan(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    goal: str = Field(min_length=1, max_length=240)
    steps: list[TaskCreate] = Field(min_length=1, max_length=8)
