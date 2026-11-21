from fastapi import APIRouter, Depends

from lib.auth import require_user
from lib.db import db
from models.content import ClassOverview, StudentSummary, TeacherOverview


router = APIRouter(prefix="/teacher", tags=["teacher"])


@router.get("/overview", response_model=TeacherOverview)
async def teacher_overview(user: dict = Depends(require_user)):
    if user.get("role") not in {"teacher", "superadmin"}:
        from fastapi import HTTPException

        raise HTTPException(status_code=403, detail="Menu ini khusus Guru")
    students = await db.users.find({"role": "student", "active": True}).sort("display_name", 1).to_list(500)
    rows: list[StudentSummary] = []
    for student in students:
        progress = await db.progress.find_one({"user_id": student["id"]}) or {}
        completed = len(progress.get("completed_material_ids", []))
        percent = round(completed / 5 * 100)
        status = "Selesai" if percent == 100 else "Sedang belajar" if percent else "Belum mulai"
        rows.append(
            StudentSummary(
                id=student["id"], display_name=student["display_name"], username=student["username"],
                class_name=student.get("class_name"), progress_percent=percent,
                best_score=progress.get("best_score", 0), status=status,
            )
        )
    by_class: dict[str, list[StudentSummary]] = {}
    for row in rows:
        by_class.setdefault(row.class_name or "Belum ditempatkan", []).append(row)
    classes = [
        ClassOverview(
            class_name=name,
            student_count=len(class_rows),
            average_score=round(sum(row.best_score for row in class_rows) / len(class_rows)) if class_rows else 0,
            completed_students=sum(1 for row in class_rows if row.progress_percent == 100),
        )
        for name, class_rows in sorted(by_class.items())
    ]
    return TeacherOverview(classes=classes, students=rows)