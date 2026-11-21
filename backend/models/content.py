from datetime import datetime

from pydantic import BaseModel, Field

from models.auth import UserPublic


class QuizQuestion(BaseModel):
    id: str
    prompt: str
    options: list[str]
    level: str = "C1"


class TeacherQuestion(QuizQuestion):
    correct_index: int
    explanation: str = ""


class TeacherQuestionInput(BaseModel):
    id: str | None = None
    prompt: str = Field(min_length=3, max_length=500)
    options: list[str] = Field(min_length=2, max_length=6)
    correct_index: int = Field(ge=0, le=5)
    level: str = Field(default="C1", pattern="^C[1-6]$")
    explanation: str = Field(default="", max_length=600)


class TeacherMaterial(BaseModel):
    id: str
    order: int
    title: str
    eyebrow: str
    summary: str
    content: str
    quiz_questions: list[TeacherQuestion]
    published: bool = True


class MaterialSaveInput(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    summary: str = Field(default="", max_length=300)
    content: str = Field(default="", max_length=20000)
    quiz_questions: list[TeacherQuestionInput] = Field(default_factory=list, max_length=30)
    published: bool = True


class AiDraftInput(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    summary: str = Field(default="", max_length=300)


class AiDraftResponse(BaseModel):
    summary: str
    content: str


class AiQuestionsResponse(BaseModel):
    questions: list[TeacherQuestionInput]


class QuizAttempt(BaseModel):
    id: str
    material_id: str
    material_title: str
    score: int
    created_at: datetime


class TeacherClassCard(BaseModel):
    name: str
    student_count: int
    quiz_attempts: int
    average_score: int | None = None
    average_progress: int


class ClassStudentRow(BaseModel):
    id: str
    display_name: str
    username: str
    progress_percent: int
    quiz_attempts: int
    best_score: int | None = None
    status: str


class ClassDetail(BaseModel):
    card: TeacherClassCard
    students: list[ClassStudentRow]


class Activity(BaseModel):
    id: str
    display_name: str
    class_name: str | None = None
    text: str
    created_at: datetime


class RecapMaterial(BaseModel):
    id: str
    order: int
    title: str


class RecapRow(BaseModel):
    id: str
    display_name: str
    class_name: str | None = None
    scores: dict[str, int]
    average: int | None = None


class RecapAttempt(BaseModel):
    display_name: str
    class_name: str | None = None
    material_title: str
    score: int
    created_at: datetime


class Recap(BaseModel):
    materials: list[RecapMaterial]
    rows: list[RecapRow]
    attempts: list[RecapAttempt]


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


class QuizReviewItem(BaseModel):
    question_id: str
    prompt: str
    options: list[str]
    selected_index: int | None = None
    correct_index: int
    is_correct: bool
    explanation: str = ""


class QuizResult(BaseModel):
    material_id: str
    score: int
    correct: int
    total: int
    feedback: str
    progress: ProgressResponse
    review: list[QuizReviewItem] = []


class AdminOverview(BaseModel):
    total_students: int
    total_teachers: int
    total_classes: int
    active_materials: int
    classes: list["ClassRow"] = []


class AdminUserRow(UserPublic):
    created_at: datetime | None = None


class ClassRow(BaseModel):
    id: str
    name: str
    academic_year: str
    student_count: int = 0
    average_progress: int = 0


class ClassCreateInput(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    academic_year: str = Field(min_length=4, max_length=20)


class ImportRow(BaseModel):
    row: int
    display_name: str
    username: str
    password: str
    class_name: str | None = None
    valid: bool
    status: str


class ImportPreview(BaseModel):
    role: str
    rows: list[ImportRow]
    valid_count: int
    invalid_count: int


class ImportCommitInput(BaseModel):
    role: str = Field(pattern="^(student|teacher)$")
    rows: list[ImportRow] = Field(max_length=1000)


class ImportCommitResult(BaseModel):
    created: int
    skipped: int
    usernames: list[str] = []


AdminOverview.model_rebuild()

class ImageUploadResponse(BaseModel):
    id: str
    url: str


class ReorderInput(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=100)


class HardQuestion(BaseModel):
    material_id: str
    material_order: int
    material_title: str
    question_id: str
    prompt: str
    correct_option: str
    attempts: int
    wrong: int
    wrong_rate: int
    common_wrong_option: str | None = None
