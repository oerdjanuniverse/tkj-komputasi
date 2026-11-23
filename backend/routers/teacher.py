import io
import json
import os
import re
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from openpyxl import Workbook

from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage
from lib.activity import aware
from lib.auth import require_teacher
from lib.db import db
from models.auth import MessageResponse
from models.content import (
    Activity, AiQuestionsResponse, ClassDetail, ClassStudentRow, MaterialSaveInput, Recap, RecapAttempt,
    RecapMaterial, RecapRow, TeacherClassCard, TeacherMaterial, TeacherQuestion, TeacherQuestionInput,
)


router = APIRouter(prefix="/teacher", tags=["teacher"])
ACTIVE = {"active": {"$ne": False}}


async def materials_active() -> list[dict]:
    return await db.materials.find(ACTIVE).sort("order", 1).to_list(100)



async def run_llm(system: str, prompt: str, tag: str) -> str:
    key = os.getenv("EMERGENT_LLM_KEY", "")
    if not key:
        raise HTTPException(status_code=503, detail="Asisten AI belum dikonfigurasi")
    chat = LlmChat(api_key=key, session_id=f"kka-{tag}-{uuid.uuid4()}", system_message=system).with_model("gemini", "gemini-3-flash-preview")
    parts: list[str] = []
    async for event in chat.stream_message(UserMessage(text=prompt)):
        if isinstance(event, TextDelta):
            parts.append(event.content)
        elif isinstance(event, StreamDone):
            break
    return "".join(parts)


def student_status(percent: int, has_scores: bool) -> str:
    if percent >= 100:
        return "Selesai"
    return "Sedang belajar" if percent or has_scores else "Belum mulai"


def student_row(student: dict, progress: dict, attempts: int, active: set[str]) -> ClassStudentRow:
    done = len([m for m in progress.get("completed_material_ids", []) if m in active])
    scores = [v for k, v in progress.get("quiz_scores", {}).items() if k in active]
    percent = round(done / max(len(active), 1) * 100)
    return ClassStudentRow(
        id=student["id"], display_name=student["display_name"], username=student["username"], progress_percent=percent,
        quiz_attempts=attempts, best_score=max(scores) if scores else None, status=student_status(percent, bool(scores)),
    )


async def attempt_counts(user_ids: list[str]) -> dict[str, int]:
    if not user_ids:
        return {}
    pipeline = [{"$match": {"user_id": {"$in": user_ids}}}, {"$group": {"_id": "$user_id", "n": {"$sum": 1}}}]
    return {row["_id"]: row["n"] async for row in db.quiz_attempts.aggregate(pipeline)}


def mean(values: list[int]) -> int | None:
    return round(sum(values) / len(values)) if values else None


async def class_detail(name: str, material_ids: list[str]) -> ClassDetail:
    students = await db.users.find({"role": "student", "active": True, "class_name": name}).sort("display_name", 1).to_list(1000)
    ids = [s["id"] for s in students]
    progress = {p["user_id"]: p for p in await db.progress.find({"user_id": {"$in": ids}}).to_list(1000)} if ids else {}
    counts = await attempt_counts(ids)
    active = set(material_ids)
    rows = [student_row(s, progress.get(s["id"], {}), counts.get(s["id"], 0), active) for s in students]
    card = TeacherClassCard(
        name=name, student_count=len(rows), quiz_attempts=sum(r.quiz_attempts for r in rows),
        average_score=mean([r.best_score for r in rows if r.best_score is not None]),
        average_progress=mean([r.progress_percent for r in rows]) or 0,
    )
    return ClassDetail(card=card, students=rows)


@router.get("/classes", response_model=list[TeacherClassCard])
async def teacher_classes(_: dict = Depends(require_teacher)):
    ids = [m["id"] for m in await materials_active()]
    classes = await db.classes.find({"active": True}).sort("name", 1).to_list(200)
    return [(await class_detail(c["name"], ids)).card for c in classes]


@router.get("/class", response_model=ClassDetail)
async def teacher_class(name: str, _: dict = Depends(require_teacher)):
    if not await db.classes.find_one({"name": name, "active": True}):
        raise HTTPException(status_code=404, detail="Kelas tidak ditemukan")
    return await class_detail(name, [m["id"] for m in await materials_active()])


@router.get("/activities", response_model=list[Activity])
async def activities(_: dict = Depends(require_teacher)):
    items = await db.activities.find().sort("created_at", -1).to_list(10)
    return [Activity(id=a["id"], display_name=a["display_name"], class_name=a.get("class_name"), text=a["text"], created_at=aware(a["created_at"])) for a in items]


async def build_recap(class_name: str) -> Recap:
    materials = await materials_active()
    ids = {m["id"] for m in materials}
    query: dict = {"role": "student", "active": True}
    if class_name != "all":
        query["class_name"] = class_name
    students = await db.users.find(query).sort([("class_name", 1), ("display_name", 1)]).to_list(2000)
    sid = [s["id"] for s in students]
    progress = {p["user_id"]: p for p in await db.progress.find({"user_id": {"$in": sid}}).to_list(2000)} if sid else {}
    rows = []
    for s in students:
        scores = {k: v for k, v in progress.get(s["id"], {}).get("quiz_scores", {}).items() if k in ids}
        rows.append(RecapRow(id=s["id"], display_name=s["display_name"], class_name=s.get("class_name"), scores=scores,
                             average=round(sum(scores.values()) / len(scores)) if scores else None))
    names = {s["id"]: s for s in students}
    attempts = [
        RecapAttempt(id=a["id"], display_name=names[a["user_id"]]["display_name"], class_name=names[a["user_id"]].get("class_name"),
                     material_title=a["material_title"], score=a["score"], created_at=aware(a["created_at"]))
        for a in await db.quiz_attempts.find({"user_id": {"$in": sid}}).sort("created_at", -1).to_list(5000)
    ] if sid else []
    return Recap(materials=[RecapMaterial(id=m["id"], order=m["order"], title=m["title"]) for m in materials], rows=rows, attempts=attempts)


@router.get("/recap", response_model=Recap)
async def recap(class_name: str = "all", _: dict = Depends(require_teacher)):
    return await build_recap(class_name)


@router.get("/recap.xlsx")
async def recap_xlsx(class_name: str = "all", _: dict = Depends(require_teacher)):
    data = await build_recap(class_name)
    wb = Workbook()
    best = wb.active
    best.title = "Nilai terbaik"
    best.append(["Siswa", "Kelas", *[f"Bagian {i + 1}" for i in range(len(data.materials))], "Rata-rata"])
    for r in data.rows:
        best.append([r.display_name, r.class_name or "", *[r.scores.get(m.id, "-") for m in data.materials], r.average if r.average is not None else "-"])
    attempts = wb.create_sheet("Semua percobaan")
    attempts.append(["Waktu (UTC)", "Siswa", "Kelas", "Bagian", "Nilai"])
    for a in data.attempts:
        attempts.append([a.created_at.strftime("%Y-%m-%d %H:%M"), a.display_name, a.class_name or "", a.material_title, a.score])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    label = "semua_kelas" if class_name == "all" else re.sub(r"[^a-zA-Z0-9]+", "_", class_name)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": f"attachment; filename=rekap_nilai_{label}.xlsx"})


def teacher_material(m: dict) -> TeacherMaterial:
    return TeacherMaterial(
        id=m["id"], order=m["order"], title=m["title"], eyebrow=m.get("eyebrow", ""), summary=m.get("summary", ""), content=m.get("content", ""),
        quiz_questions=[TeacherQuestion(id=q["id"], prompt=q["prompt"], options=q["options"], correct_index=q["correct_index"], level=q.get("level", "C1")) for q in m.get("quiz_questions", [])],
    )


def clean_questions(items: list[TeacherQuestionInput]) -> list[dict]:
    out = []
    for q in items:
        options = [o.strip() for o in q.options if o.strip()]
        if len(options) < 2 or q.correct_index >= len(options):
            raise HTTPException(status_code=400, detail="Setiap soal butuh minimal 2 pilihan dan kunci jawaban yang valid")
        out.append({"id": q.id or str(uuid.uuid4())[:8], "prompt": q.prompt.strip(), "options": options, "correct_index": q.correct_index, "level": q.level})
    return out


@router.get("/materials", response_model=list[TeacherMaterial])
async def list_materials(_: dict = Depends(require_teacher)):
    return [teacher_material(m) for m in await materials_active()]


@router.post("/materials", response_model=TeacherMaterial)
async def create_material(input: MaterialSaveInput, _: dict = Depends(require_teacher)):
    last = await db.materials.find(ACTIVE).sort("order", -1).to_list(1)
    order = (last[0]["order"] + 1) if last else 1
    doc = {"id": str(uuid.uuid4()), "order": order, "eyebrow": f"BAGIAN {order:02d}", "title": input.title.strip(), "summary": input.summary.strip(),
           "content": input.content.strip(), "quiz_questions": clean_questions(input.quiz_questions), "active": True, "created_at": datetime.now(timezone.utc)}
    await db.materials.insert_one(doc)
    return teacher_material(doc)


@router.put("/materials/{material_id}", response_model=TeacherMaterial)
async def update_material(material_id: str, input: MaterialSaveInput, _: dict = Depends(require_teacher)):
    update = {"title": input.title.strip(), "summary": input.summary.strip(), "content": input.content.strip(),
              "quiz_questions": clean_questions(input.quiz_questions), "updated_at": datetime.now(timezone.utc)}
    result = await db.materials.find_one_and_update({"id": material_id, **ACTIVE}, {"$set": update}, return_document=True)
    if not result:
        raise HTTPException(status_code=404, detail="Bagian materi tidak ditemukan")
    return teacher_material(result)


@router.delete("/materials/{material_id}", response_model=MessageResponse)
async def delete_material(material_id: str, _: dict = Depends(require_teacher)):
    result = await db.materials.update_one({"id": material_id, **ACTIVE}, {"$set": {"active": False, "deleted_at": datetime.now(timezone.utc)}})
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Bagian materi tidak ditemukan")
    remaining = await materials_active()
    for index, m in enumerate(remaining, start=1):
        await db.materials.update_one({"id": m["id"]}, {"$set": {"order": index, "eyebrow": f"BAGIAN {index:02d}"}})
    return MessageResponse(message="Bagian materi dihapus")


@router.post("/materials/ai-questions", response_model=AiQuestionsResponse)
async def ai_questions(input: MaterialSaveInput, _: dict = Depends(require_teacher)):
    system = (
        "Anda penyusun soal KKA untuk siswa Kelas 10 TKJ, khusus materi Berpikir Komputasional "
        "(dekomposisi, pengenalan pola, abstraksi, algoritma) dengan konteks TKJ/jaringan. "
        "Jika bahan di luar topik itu, tetap buat soal hanya tentang Berpikir Komputasional. "
        "Balas HANYA JSON array tanpa teks lain."
    )
    prompt = (
        f"Judul bagian: {input.title}\nIsi materi: {input.content[:4000] or '(kosong, gunakan judul)'}\n\n"
        "Buat 3 soal pilihan ganda Bahasa Indonesia dengan 4 pilihan. Format: "
        '[{"prompt": "...", "options": ["A","B","C","D"], "correct_index": 0, "level": "C2"}] '
        "level salah satu C1, C2, C3, C4. Variasikan posisi jawaban benar."
    )
    try:
        text = await run_llm(system, prompt, "questions")
    except HTTPException:
        raise  # 503 when the key is missing
    except Exception:
        raise HTTPException(status_code=502, detail="AI belum berhasil membuat soal. Coba lagi sebentar.")
    return AiQuestionsResponse(questions=parse_ai_questions(text))


def parse_ai_questions(text: str) -> list[TeacherQuestionInput]:
    keys = ("prompt", "options", "correct_index", "level")
    try:
        raw = json.loads(text[text.index("["): text.rindex("]") + 1])
        return [TeacherQuestionInput(**{k: q[k] for k in keys if k in q}) for q in raw][:5]
    except Exception:
        raise HTTPException(status_code=502, detail="AI belum berhasil membuat soal. Coba lagi sebentar.")

