import io
import json
import re
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from pypdf import PdfReader

from emergentintegrations.llm.chat import StreamDone, TextDelta, UserMessage
from lib.llm import GROUNDING_RULES, friendly_llm_error, gemini_chat, gemini_key
from lib.activity import aware
from lib.auth import require_teacher
from lib.db import db
from lib.security import enforce_ai_quota, xlsx_safe
from models.auth import MessageResponse
from models.content import (
    AiDraftInput, PdfTextResponse,
    Activity, AiQuestionsResponse, ClassDetail, ClassStudentRow, MaterialSaveInput, Recap, RecapAttempt,
    RecapMaterial, RecapRow, TeacherClassCard, TeacherMaterial, TeacherQuestion, TeacherQuestionInput,
)


router = APIRouter(prefix="/teacher", tags=["teacher"])
ACTIVE = {"active": {"$ne": False}}


async def materials_active() -> list[dict]:
    return await db.materials.find(ACTIVE).sort("order", 1).to_list(100)



async def run_llm(system: str, prompt: str, tag: str) -> str:
    if not gemini_key():
        raise HTTPException(status_code=503, detail="API key Gemini belum diatur")
    chat = gemini_chat(f"kka-{tag}-{uuid.uuid4()}", system + "\n" + GROUNDING_RULES)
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


def student_filter(class_name: str) -> dict:
    query: dict = {"role": "student", "active": True}
    if class_name != "all":
        query["class_name"] = class_name
    return query


def recap_row(student: dict, progress: dict, material_ids: set[str], final_id: str | None) -> RecapRow:
    """Average covers the sub-bab exercises only; the final Bab 1 test is reported in its own column."""
    all_scores = progress.get("quiz_scores", {})
    scores = {k: v for k, v in all_scores.items() if k in material_ids}
    return RecapRow(id=student["id"], display_name=student["display_name"], class_name=student.get("class_name"),
                    scores=scores, average=mean(list(scores.values())), final_score=all_scores.get(final_id) if final_id else None)


async def recap_attempts(students: list[dict]) -> list[RecapAttempt]:
    if not students:
        return []
    by_id = {s["id"]: s for s in students}
    cursor = db.quiz_attempts.find({"user_id": {"$in": list(by_id)}}).sort("created_at", -1)
    return [
        RecapAttempt(id=a["id"], display_name=by_id[a["user_id"]]["display_name"], class_name=by_id[a["user_id"]].get("class_name"),
                     material_title=a["material_title"], score=a["score"], created_at=aware(a["created_at"]))
        for a in await cursor.to_list(5000)
    ]


async def build_recap(class_name: str) -> Recap:
    active = await materials_active()
    materials = [m for m in active if not m.get("final")]
    final = next((m for m in active if m.get("final")), None)
    ids = {m["id"] for m in materials}
    final_id = final["id"] if final else None
    students = await db.users.find(student_filter(class_name)).sort([("class_name", 1), ("display_name", 1)]).to_list(2000)
    sid = [s["id"] for s in students]
    progress = {p["user_id"]: p for p in await db.progress.find({"user_id": {"$in": sid}}).to_list(2000)} if sid else {}
    return Recap(
        materials=[RecapMaterial(id=m["id"], order=m["order"], title=m["title"]) for m in materials],
        rows=[recap_row(s, progress.get(s["id"], {}), ids, final_id) for s in students],
        attempts=await recap_attempts(students),
        final=RecapMaterial(id=final["id"], order=final["order"], title=final["title"]) if final else None,
    )


@router.get("/recap", response_model=Recap)
async def recap(class_name: str = "all", _: dict = Depends(require_teacher)):
    return await build_recap(class_name)


@router.get("/recap.xlsx")
async def recap_xlsx(class_name: str = "all", _: dict = Depends(require_teacher)):
    data = await build_recap(class_name)
    wb = Workbook()
    best = wb.active
    best.title = "Nilai terbaik"
    best.append([xlsx_safe(v) for v in ["Siswa", "Kelas", *[f"Bagian {m.order}" for m in data.materials], "Rata-rata", *([data.final.title] if data.final else [])]])
    for r in data.rows:
        final_cell = [r.final_score if r.final_score is not None else "-"] if data.final else []
        best.append([xlsx_safe(r.display_name), xlsx_safe(r.class_name or ""), *[r.scores.get(m.id, "-") for m in data.materials], r.average if r.average is not None else "-", *final_cell])
    attempts = wb.create_sheet("Semua percobaan")
    attempts.append(["Waktu (UTC)", "Siswa", "Kelas", "Bagian", "Nilai"])
    for a in data.attempts:
        attempts.append([a.created_at.strftime("%Y-%m-%d %H:%M"), xlsx_safe(a.display_name), xlsx_safe(a.class_name or ""), xlsx_safe(a.material_title), a.score])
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


def auto_summary(summary: str, content: str) -> str:
    """Students see the summary under each section title; derive one from the first sentence when empty."""
    if summary.strip():
        return summary.strip()
    first = re.split(r"(?<=[.!?])\s", content.strip(), maxsplit=1)[0] if content.strip() else ""
    return first[:157] + "..." if len(first) > 160 else first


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
    # New sections go before the final Bab 1 test, which always stays last.
    order = await db.materials.count_documents({**ACTIVE, "final": {"$ne": True}}) + 1
    await db.materials.update_many({**ACTIVE, "final": True}, {"$set": {"order": order + 1, "eyebrow": f"BAGIAN {order + 1:02d}"}})
    doc = {"id": str(uuid.uuid4()), "order": order, "eyebrow": f"BAGIAN {order:02d}", "title": input.title.strip(), "summary": auto_summary(input.summary, input.content),
           "content": input.content.strip(), "quiz_questions": clean_questions(input.quiz_questions), "active": True, "created_at": datetime.now(timezone.utc)}
    await db.materials.insert_one(doc)
    return teacher_material(doc)


@router.put("/materials/{material_id}", response_model=TeacherMaterial)
async def update_material(material_id: str, input: MaterialSaveInput, _: dict = Depends(require_teacher)):
    update = {"title": input.title.strip(), "summary": auto_summary(input.summary, input.content), "content": input.content.strip(),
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
async def ai_questions(input: MaterialSaveInput, user: dict = Depends(require_teacher)):
    await enforce_ai_quota(user["id"], "teacher")
    system = (
        "Anda penyusun soal KKA untuk siswa Kelas 10 TKJ. Setiap soal, pilihan, dan kunci jawaban WAJIB diambil dari "
        "TEKS SUMBER BAB 1 Berpikir Komputasional di bawah (utamakan sub-bab yang paling sesuai dengan judul/isi bagian). "
        "Jangan membuat soal tentang fakta, istilah, contoh, atau topik yang tidak tertulis di teks sumber. "
        "Jika isi bagian dari guru di luar Bab 1, abaikan diam-diam dan tetap buat soal hanya dari teks sumber Bab 1; "
        "jangan menulis permintaan maaf, catatan, atau penjelasan di dalam teks soal. "
        "Balas HANYA JSON array tanpa teks lain."
    )
    prompt = (
        f"Judul bagian: {input.title}\nIsi materi: {input.content[:4000] or '(kosong, gunakan judul)'}\n\n"
        "Buat 3 soal pilihan ganda Bahasa Indonesia dengan 4 pilihan. Format: "
        '[{"prompt": "...", "options": ["A","B","C","D"], "correct_index": 0, "level": "C2"}] '
        "level salah satu C1, C2, C3, C4. Variasikan posisi jawaban benar."
    )
    return AiQuestionsResponse(questions=parse_ai_questions(await generate_or_502(system, prompt)))


async def generate_or_502(system: str, prompt: str) -> str:
    try:
        return await run_llm(system, prompt, "questions")
    except HTTPException:
        raise  # 503 when the key is missing
    except Exception as exc:
        raise HTTPException(status_code=502, detail=friendly_llm_error(exc))


def parse_ai_questions(text: str) -> list[TeacherQuestionInput]:
    keys = ("prompt", "options", "correct_index", "level")
    try:
        raw = json.loads(text[text.index("["): text.rindex("]") + 1])
        return [TeacherQuestionInput(**{k: q[k] for k in keys if k in q}) for q in raw][:5]
    except Exception:
        raise HTTPException(status_code=502, detail="AI belum berhasil membuat soal. Coba lagi sebentar.")



MAX_PDF_BYTES = 10 * 1024 * 1024
MAX_CONTENT_CHARS = 40000


def tidy_pdf_text(raw: str) -> str:
    """Join hard-wrapped lines into paragraphs; keep blank lines and list items as breaks."""
    text = raw.replace("\r", "").replace("\u00ad", "")
    text = re.sub(r"-\n(?=[a-z])", "", text)  # re-join words hyphenated across lines
    paragraphs = []
    for block in re.split(r"\n\s*\n", text):
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        merged: list[str] = []
        for line in lines:
            starts_item = re.match(r"^(\d+[.)]|[-•*▪])\s", line)
            # A hard-wrapped sentence continues on a line that starts lowercase; headings and new sentences don't.
            if merged and not starts_item and line[:1].islower() and not re.search(r"[.:!?]$", merged[-1]):
                merged[-1] = f"{merged[-1]} {line}"
            else:
                merged.append(line)
        if merged:
            paragraphs.append("\n".join(merged))
    return re.sub(r"[ \t]{2,}", " ", "\n\n".join(paragraphs)).strip()


def extract_pdf_text(data: bytes) -> tuple[str, int]:
    """Returns (tidied text, page count); every failure becomes a 400 the teacher can act on."""
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise HTTPException(status_code=400, detail="PDF terkunci kata sandi. Buka kuncinya lalu unggah ulang.")
        return tidy_pdf_text("\n\n".join(page.extract_text() or "" for page in reader.pages)), len(reader.pages)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="PDF tidak dapat dibaca. Coba simpan ulang PDF-nya lalu unggah lagi.")


@router.post("/materials/pdf-text", response_model=PdfTextResponse)
async def pdf_text(file: UploadFile = File(...), _: dict = Depends(require_teacher)):
    data = await file.read(MAX_PDF_BYTES + 1)
    if len(data) > MAX_PDF_BYTES:
        raise HTTPException(status_code=400, detail="Ukuran PDF maksimal 10 MB")
    if not data.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Berkas harus berformat PDF")
    text, pages = extract_pdf_text(data)
    if len(text) < 30:
        raise HTTPException(status_code=400, detail="Tidak ada teks yang bisa diambil. PDF ini kemungkinan hasil scan atau gambar.")
    title = re.sub(r"[_-]+", " ", (file.filename or "").rsplit(".", 1)[0]).strip()[:120]
    return PdfTextResponse(title=title, content=text[:MAX_CONTENT_CHARS], pages=pages, truncated=len(text) > MAX_CONTENT_CHARS)


DRAFT_SYSTEM = (
    "Anda penulis bahan ajar KKA untuk siswa Kelas 10 Jurusan TKJ, KHUSUS elemen Berpikir Komputasional "
    "(dekomposisi, pengenalan pola, abstraksi, algoritma, dan penerapannya pada masalah TKJ/jaringan dasar). "
    "Jika judul di luar topik itu, tetap tulis materi Berpikir Komputasional yang paling dekat dengan judul dalam konteks TKJ."
)


def draft_prompt(title: str) -> str:
    return (
        f"Tulis materi bacaan lengkap berjudul: {title}\n\n"
        "Ketentuan: Bahasa Indonesia baku yang ramah untuk siswa kelas 10, 600-900 kata, teks biasa tanpa markdown "
        "(tanpa #, **, atau tabel). Pisahkan paragraf dengan satu baris kosong. Susunan: "
        "pengertian dan tujuan; penjelasan konsep inti; minimal dua contoh nyata di lab/praktik TKJ (misalnya instalasi "
        "jaringan, troubleshooting koneksi, konfigurasi IP); langkah-langkah bernomor ('1. ', '2. ') bila relevan; "
        "kesalahan yang sering terjadi; rangkuman singkat; dan paragraf terakhir diawali 'Coba pikirkan:' berisi dua "
        "pertanyaan refleksi. Jangan menulis judul ulang di awal. Semua isi, contoh, dan istilah WAJIB diambil dari TEKS SUMBER Bab 1; "
        "jika judul tidak tercakup Bab 1, tulis materi dari sub-bab Bab 1 yang paling dekat dan sebutkan sub-babnya."
    )


@router.post("/materials/ai-draft")
async def ai_draft(input: AiDraftInput, user: dict = Depends(require_teacher)):
    if not gemini_key():
        raise HTTPException(status_code=503, detail="API key Gemini belum diatur")
    await enforce_ai_quota(user["id"], "teacher")

    async def events():
        try:
            chat = gemini_chat(f"kka-draft-{uuid.uuid4()}", DRAFT_SYSTEM + "\n" + GROUNDING_RULES)
            async for event in chat.stream_message(UserMessage(text=draft_prompt(input.title.strip()))):
                if isinstance(event, TextDelta):
                    yield f"data: {json.dumps({'content': event.content}, ensure_ascii=False)}\n\n"
                elif isinstance(event, StreamDone):
                    break
            yield f"event: done\ndata: {json.dumps({'ok': True})}\n\n"
        except Exception as exc:
            yield f"event: error\ndata: {json.dumps({'error': friendly_llm_error(exc)}, ensure_ascii=False)}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
