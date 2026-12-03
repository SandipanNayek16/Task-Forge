from datetime import datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Register(Input):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("name cannot be blank")
        return value


class Login(Input):
    email: EmailStr = Field(max_length=254)
    password: str = Field(max_length=128)


class ProjectInput(Input):
    name: str = Field(min_length=1, max_length=150)
    description: str = Field(default="", max_length=10000)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("name cannot be blank")
        return value


class ProjectPatch(Input):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=10000)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value):
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("name cannot be blank")
        return value


class MemberInput(Input):
    email: EmailStr = Field(max_length=254)


class TaskInput(Input):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=10000)
    assignee_id: str | None = None
    parent_task_id: str | None = None
    priority: Literal["low", "medium", "high"] = "medium"
    due_date: datetime | None = None

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("title cannot be blank")
        return value

    @field_validator("assignee_id")
    @classmethod
    def validate_assignee_id(cls, value):
        return str(UUID(value)) if value is not None else value

    @field_validator("parent_task_id")
    @classmethod
    def validate_parent_task_id(cls, value):
        return str(UUID(value)) if value is not None else value


class TaskPatch(Input):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=10000)
    assignee_id: str | None = None
    priority: Literal["low", "medium", "high"] | None = None
    status: Literal["todo", "in_progress", "completed"] | None = None
    due_date: datetime | None = None

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value):
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("title cannot be blank")
        return value

    @field_validator("assignee_id")
    @classmethod
    def validate_assignee_id(cls, value):
        return str(UUID(value)) if value is not None else value
