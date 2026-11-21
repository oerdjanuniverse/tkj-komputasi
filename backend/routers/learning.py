from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response

from lib.activity import aware, log_activity
from lib.auth import require_user
from lib.db import db
from models.content import MaterialResponse, ProgressResponse, QuizAttempt, QuizQuestion, QuizResult, QuizReviewItem, QuizSubmitInput


router = APIRouter(prefix="/learning", tags=["learning"])
ACTIVE = {"active": {"$ne": False}, "published": {"$ne": False}}  # students only see published sections


def material_response(material: dict) -> MaterialResponse:
    questions = [QuizQuestion(id=q["id"], prompt=q["prompt"], options=q["options"], level=q.get("level", "C1")) for q in material.get("quiz_questions", [])]
    return MaterialResponse(
        id=material["id"], order=material["order"], title=material["title"], eyebrow=material.get("eyebrow", ""),
        summary=material.get("summary", ""), content=material.get("content", ""), quiz_questions=questions,
    )


async def active_material_ids() -> list[str]:
    return [m["id"] for m in await db.materials.find(ACTIVE, {"id": 1}).sort("order", 1).to_list(100)]


async def get_or_create_progress(user_id: str) -> dict:
    progress = await db.progress.find_one({"user_id": user_id})
    if progress:
        return progress
    progress = {"id": str(uuid.uuid4()), "user_id": user_id, "completed_material_ids": [], "quiz_scores": {}, "best_score": 0, "updated_at": datetime.now(timezone.utc)}
    await db.progress.insert_one(progress)
    return progress


def progress_response(progress: dict, material_ids: list[str]) -> ProgressResponse:
    active = set(material_ids)
    completed = [m for m in progress.get("completed_material_ids", []) if m in active]
    scores = {k: v for k, v in progress.get("quiz_scores", {}).items() if k in active}
    return ProgressResponse(
        completed_material_ids=completed, quiz_scores=scores, best_score=max(scores.values(), default=0),
        completed_count=len(completed), total_materials=len(material_ids), updated_at=aware(progress.get("updated_at")),
    )


@router.get("/materials", response_model=list[MaterialResponse])
async def list_materials(_: dict = Depends(require_user)):
    materials = await db.materials.find(ACTIVE).sort("order", 1).to_list(100)
    return [material_response(item) for item in materials]


@router.get("/progress", response_model=ProgressResponse)
async def get_progress(user: dict = Depends(require_user)):
    return progress_response(await get_or_create_progress(user["id"]), await active_material_ids())


@router.get("/attempts", response_model=list[QuizAttempt])
async def my_attempts(user: dict = Depends(require_user)):
    items = await db.quiz_attempts.find({"user_id": user["id"]}).sort("created_at", -1).to_list(200)
    return [QuizAttempt(id=a["id"], material_id=a["material_id"], material_title=a["material_title"], score=a["score"], created_at=aware(a["created_at"])) for a in items]


@router.post("/materials/{material_id}/complete", response_model=ProgressResponse)
async def complete_material(material_id: str, user: dict = Depends(require_user)):
    material = await db.materials.find_one({"id": material_id, **ACTIVE})
    if not material:
        raise HTTPException(status_code=404, detail="Materi tidak ditemukan")
    progress = await get_or_create_progress(user["id"])
    completed = list(dict.fromkeys([*progress.get("completed_material_ids", []), material_id]))
    now = datetime.now(timezone.utc)
    if material_id not in progress.get("completed_material_ids", []):
        await log_activity(user, f"menandai Bagian {material['order']} selesai dibaca")
    await db.progress.update_one({"user_id": user["id"]}, {"$set": {"completed_material_ids": completed, "updated_at": now}})
    progress.update({"completed_material_ids": completed, "updated_at": now})
    return progress_response(progress, await active_material_ids())


@router.post("/quiz/submit", response_model=QuizResult)
async def submit_quiz(input: QuizSubmitInput, user: dict = Depends(require_user)):
    material = await db.materials.find_one({"id": input.material_id, **ACTIVE})
    if not material:
        raise HTTPException(status_code=404, detail="Materi tidak ditemukan")
    questions = material.get("quiz_questions", [])
    correct = sum(1 for q in questions if input.answers.get(q["id"]) == q["correct_index"])
    score = round(correct / len(questions) * 100) if questions else 0
    progress = await get_or_create_progress(user["id"])
    completed = list(dict.fromkeys([*progress.get("completed_material_ids", []), input.material_id]))
    scores = dict(progress.get("quiz_scores", {}))
    scores[input.material_id] = max(score, scores.get(input.material_id, 0))
    now = datetime.now(timezone.utc)
    await db.progress.update_one({"user_id": user["id"]}, {"$set": {"completed_material_ids": completed, "quiz_scores": scores, "best_score": max(scores.values()), "updated_at": now}})
    await db.quiz_attempts.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["id"], "material_id": input.material_id,
        "material_title": material["title"], "score": score, "created_at": now,
        # per-question detail feeds the "Soal tersulit" recap
        "class_name": user.get("class_name"),
        "answers": {q["id"]: input.answers.get(q["id"]) for q in questions},
        "results": {q["id"]: input.answers.get(q["id"]) == q["correct_index"] for q in questions},
    })
    await log_activity(user, f"menyelesaikan latihan Bagian {material['order']} dengan nilai {score}")
    progress.update({"completed_material_ids": completed, "quiz_scores": scores, "updated_at": now})
    feedback = "Mantap, pemahamanmu sudah kuat." if score >= 80 else "Coba baca ulang materi lalu ulangi latihan ini."
    review = [
        QuizReviewItem(question_id=q["id"], prompt=q["prompt"], options=q["options"], selected_index=input.answers.get(q["id"]),
                       correct_index=q["correct_index"], is_correct=input.answers.get(q["id"]) == q["correct_index"],
                       explanation=q.get("explanation", ""))
        for q in questions
    ]
    return QuizResult(material_id=input.material_id, score=score, correct=correct, total=len(questions), feedback=feedback,
                      progress=progress_response(progress, await active_material_ids()), review=review)


@router.get("/images/{image_id}")
async def get_image(image_id: str, _: dict = Depends(require_user)):
    image = await db.material_images.find_one({"id": image_id})
    if not image:
        raise HTTPException(status_code=404, detail="Gambar tidak ditemukan")
    return Response(content=image["data"], media_type=image["content_type"], headers={"Cache-Control": "private, max-age=86400"})
