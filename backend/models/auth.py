from typing import Literal

from pydantic import BaseModel, Field


Role = Literal["student", "teacher", "superadmin"]


class UserPublic(BaseModel):
    id: str
    username: str
    display_name: str
    role: Role
    class_name: str | None = None
    active: bool = True


class LoginInput(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=128)
    role: Role


class ChangePasswordInput(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class CreateUserInput(BaseModel):
    username: str = Field(min_length=3, max_length=80, pattern=r"^[a-zA-Z0-9_]+$")
    display_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    role: Literal["student", "teacher"]
    class_name: str | None = Field(default=None, max_length=40)


class ResetPasswordInput(BaseModel):
    new_password: str = Field(min_length=6, max_length=128)


class MessageResponse(BaseModel):
    message: str