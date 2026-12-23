from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Question = Annotated[str, StringConstraints(min_length=2, max_length=1200)]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Selection(Model):
    technology: Literal["python", "sql", "git", "docker"]


class Turn(Model):
    question: Question
    answer: str = Field(min_length=1, max_length=1400)


class Ask(Selection):
    question: Question
    history: list[Turn] = Field(default_factory=list, max_length=3)


class Activity(Selection):
    topic: str = Field(min_length=2, max_length=160)
    difficulty: Literal["Beginner", "Intermediate", "Advanced"]


class Review(Activity):
    question: str = Field(min_length=2, max_length=4000)
    # Stripping whitespace can change the meaning of indented Python code.
    submission: Annotated[
        str,
        StringConstraints(
            strip_whitespace=False, min_length=1, max_length=6500, pattern=r"\S"
        ),
    ]
