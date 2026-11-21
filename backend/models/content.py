from datetime import datetime

from pydantic import BaseModel, Field

from models.auth import UserPublic


class QuizQuestion(BaseModel):
    id: str
    prompt: str
    options: list[str]


class MaterialResponse(BaseModel):
    id: str
    order: int
    title: str
    eyebrow: str
    summary: str
    content: str
    quiz_questions: list[QuizQuestion]


class ProgressResponse(BaseModel):
    completed_material_ids: list[str]
    quiz_scores: dict[str, int]
    best_score: int = 0
    completed_count: int = 0
    total_materials: int = 5
    updated_at: datetime | None = None


class QuizSubmitInput(BaseModel):
    material_id: str
    answers: dict[str, int]


class QuizResult(BaseModel):
    material_id: str
    score: int
    correct: int
    total: int
    feedback: str
    progress: ProgressResponse


class ClassOverview(BaseModel):
    class_name: str
    student_count: int
    average_score: int
    completed_students: int


class StudentSummary(BaseModel):
    id: str
    display_name: str
    username: str
    class_name: str | None = None
    progress_percent: int
    best_score: int
    status: str


class TeacherOverview(BaseModel):
    classes: list[ClassOverview]
    students: list[StudentSummary]


class AdminOverview(BaseModel):
    total_students: int
    total_teachers: int
    total_classes: int
    active_materials: int


class AdminUserRow(UserPublic):
    created_at: datetime | None = None