from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import require_user
from lib.db import db
from models.content import MaterialResponse, ProgressResponse, QuizQuestion, QuizResult, QuizSubmitInput


router = APIRouter(prefix="/learning", tags=["learning"])


def material_response(material: dict) -> MaterialResponse:
    questions = [QuizQuestion(id=q["id"], prompt=q["prompt"], options=q["options"]) for q in material.get("quiz_questions", [])]
    return MaterialResponse(
        id=material["id"],
        order=material["order"],
        title=material["title"],
        eyebrow=material["eyebrow"],
        summary=material["summary"],
        content=material["content"],
        quiz_questions=questions,
    )


async def get_or_create_progress(user_id: str) -> dict:
    progress = await db.progress.find_one({"user_id": user_id})
    if progress:
        return progress
    progress = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "completed_material_ids": [],
        "quiz_scores": {},
        "best_score": 0,
        "updated_at": datetime.now(timezone.utc),
    }
    await db.progress.insert_one(progress)
    return progress


def progress_response(progress: dict, total_materials: int = 5) -> ProgressResponse:
    completed = progress.get("completed_material_ids", [])
    return ProgressResponse(
        completed_material_ids=completed,
        quiz_scores=progress.get("quiz_scores", {}),
        best_score=progress.get("best_score", 0),
        completed_count=len(completed),
        total_materials=total_materials,
        updated_at=progress.get("updated_at"),
    )


@router.get("/materials", response_model=list[MaterialResponse])
async def list_materials(user: dict = Depends(require_user)):
    _ = user
    materials = await db.materials.find().sort("order", 1).to_list(20)
    return [material_response(item) for item in materials]


@router.get("/progress", response_model=ProgressResponse)
async def get_progress(user: dict = Depends(require_user)):
    progress = await get_or_create_progress(user["id"])
    material_count = await db.materials.count_documents({})
    return progress_response(progress, material_count or 5)


@router.post("/materials/{material_id}/complete", response_model=ProgressResponse)
async def complete_material(material_id: str, user: dict = Depends(require_user)):
    material = await db.materials.find_one({"id": material_id})
    if not material:
        raise HTTPException(status_code=404, detail="Materi tidak ditemukan")
    progress = await get_or_create_progress(user["id"])
    completed = set(progress.get("completed_material_ids", []))
    completed.add(material_id)
    now = datetime.now(timezone.utc)
    await db.progress.update_one(
        {"user_id": user["id"]},
        {"$set": {"completed_material_ids": list(completed), "updated_at": now}},
    )
    progress["completed_material_ids"] = list(completed)
    progress["updated_at"] = now
    material_count = await db.materials.count_documents({})
    return progress_response(progress, material_count or 5)


@router.post("/quiz/submit", response_model=QuizResult)
async def submit_quiz(input: QuizSubmitInput, user: dict = Depends(require_user)):
    material = await db.materials.find_one({"id": input.material_id})
    if not material:
        raise HTTPException(status_code=404, detail="Materi tidak ditemukan")
    questions = material.get("quiz_questions", [])
    correct = sum(1 for question in questions if input.answers.get(question["id"]) == question["correct_index"])
    score = round(correct / len(questions) * 100) if questions else 0
    progress = await get_or_create_progress(user["id"])
    completed = set(progress.get("completed_material_ids", []))
    completed.add(input.material_id)
    scores = dict(progress.get("quiz_scores", {}))
    scores[input.material_id] = score
    now = datetime.now(timezone.utc)
    await db.progress.update_one(
        {"user_id": user["id"]},
        {"$set": {"completed_material_ids": list(completed), "quiz_scores": scores, "best_score": max([score, *scores.values()]), "updated_at": now}},
    )
    progress.update({"completed_material_ids": list(completed), "quiz_scores": scores, "best_score": max([score, *scores.values()]), "updated_at": now})
    feedback = "Mantap, pemahamanmu sudah kuat." if score >= 80 else "Coba baca ulang ringkasan materi lalu ulangi latihan ini."
    return QuizResult(
        material_id=input.material_id,
        score=score,
        correct=correct,
        total=len(questions),
        feedback=feedback,
        progress=progress_response(progress, await db.materials.count_documents({}) or 5),
    )