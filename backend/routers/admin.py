from datetime import datetime, timezone
import io
import re
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from openpyxl import Workbook, load_workbook

from lib.auth import hash_password_async, public_user, require_superadmin
from lib.db import db
from models.auth import CreateUserInput, MessageResponse, ResetPasswordInput
from models.content import (
    AdminOverview, AdminUserRow, ClassCreateInput, ClassRow, ImportCommitInput,
    ImportCommitResult, ImportPreview, ImportRow,
)


router = APIRouter(prefix="/admin", tags=["admin"])
USERNAME_RE = re.compile(r"^[a-z0-9_]{3,80}$")
TOTAL_MATERIALS = 5


async def class_rows() -> list[ClassRow]:
    classes = await db.classes.find({"active": True}).sort("name", 1).to_list(200)
    rows: list[ClassRow] = []
    for item in classes:
        students = await db.users.find({"role": "student", "active": True, "class_name": item["name"]}, {"id": 1}).to_list(1000)
        ids = [s["id"] for s in students]
        progress = await db.progress.find({"user_id": {"$in": ids}}, {"completed_material_ids": 1}).to_list(1000) if ids else []
        done = sum(len(p.get("completed_material_ids", [])) for p in progress)
        avg = round(done / (len(ids) * TOTAL_MATERIALS) * 100) if ids else 0
        rows.append(ClassRow(id=item["id"], name=item["name"], academic_year=item["academic_year"], student_count=len(ids), average_progress=avg))
    return rows


async def active_class_names() -> set[str]:
    return {c["name"] for c in await db.classes.find({"active": True}, {"name": 1}).to_list(200)}


@router.get("/overview", response_model=AdminOverview)
async def admin_overview(_: dict = Depends(require_superadmin)):
    students = await db.users.count_documents({"role": "student", "active": True})
    teachers = await db.users.count_documents({"role": "teacher", "active": True})
    materials = await db.materials.count_documents({})
    classes = await class_rows()
    return AdminOverview(total_students=students, total_teachers=teachers, total_classes=len(classes), active_materials=materials, classes=classes)


@router.get("/classes", response_model=list[ClassRow])
async def list_classes(_: dict = Depends(require_superadmin)):
    return await class_rows()


@router.post("/classes", response_model=ClassRow)
async def create_class(input: ClassCreateInput, _: dict = Depends(require_superadmin)):
    name = re.sub(r"\s+", " ", input.name).strip()
    if await db.classes.find_one({"name": name, "active": True}):
        raise HTTPException(status_code=409, detail="Nama kelas sudah terdaftar")
    doc = {"id": str(uuid.uuid4()), "name": name, "academic_year": input.academic_year.strip(), "active": True, "created_at": datetime.now(timezone.utc)}
    await db.classes.insert_one(doc)
    return ClassRow(id=doc["id"], name=name, academic_year=doc["academic_year"])


@router.delete("/classes/{class_id}", response_model=MessageResponse)
async def delete_class(class_id: str, _: dict = Depends(require_superadmin)):
    item = await db.classes.find_one({"id": class_id, "active": True})
    if not item:
        raise HTTPException(status_code=404, detail="Kelas tidak ditemukan")
    count = await db.users.count_documents({"role": "student", "active": True, "class_name": item["name"]})
    if count:
        raise HTTPException(status_code=409, detail=f"Kelas {item['name']} masih berisi {count} siswa, sehingga tidak dapat dihapus. Pindahkan atau hapus akun siswanya lebih dahulu di menu Kelola Pengguna.")
    await db.classes.update_one({"id": class_id}, {"$set": {"active": False, "deleted_at": datetime.now(timezone.utc)}})
    return MessageResponse(message="Kelas dihapus")


@router.get("/users", response_model=list[AdminUserRow])
async def list_users(_: dict = Depends(require_superadmin)):
    users = await db.users.find({"role": {"$in": ["student", "teacher"]}, "active": True}).sort("display_name", 1).to_list(2000)
    return [AdminUserRow(**public_user(user), created_at=user.get("created_at")) for user in users]


@router.post("/users", response_model=AdminUserRow)
async def create_user(input: CreateUserInput, _: dict = Depends(require_superadmin)):
    username = input.username.strip().lower()
    if await db.users.find_one({"username": username}):
        raise HTTPException(status_code=409, detail="Username sudah digunakan")
    if input.role == "student" and input.class_name not in await active_class_names():
        raise HTTPException(status_code=400, detail="Kelas belum terdaftar di menu Kelola Kelas")
    user = {
        "id": str(uuid.uuid4()), "username": username, "display_name": input.display_name.strip(),
        "password_hash": await hash_password_async(input.password), "role": input.role,
        "class_name": input.class_name if input.role == "student" else None,
        "active": True, "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(user)
    return AdminUserRow(**public_user(user), created_at=user["created_at"])


@router.delete("/users/{user_id}", response_model=MessageResponse)
async def delete_user(user_id: str, _: dict = Depends(require_superadmin)):
    result = await db.users.update_one(
        {"id": user_id, "role": {"$in": ["student", "teacher"]}, "active": True},
        {"$set": {"active": False, "deleted_at": datetime.now(timezone.utc)}},
    )
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan")
    await db.sessions.delete_many({"user_id": user_id})
    return MessageResponse(message="Akun dihapus")


@router.post("/users/{user_id}/reset-password", response_model=MessageResponse)
async def reset_password(user_id: str, input: ResetPasswordInput, _: dict = Depends(require_superadmin)):
    result = await db.users.update_one(
        {"id": user_id, "role": {"$in": ["student", "teacher"]}, "active": True},
        {"$set": {"password_hash": await hash_password_async(input.new_password)}},
    )
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan")
    await db.sessions.delete_many({"user_id": user_id})  # old logins stop working after a reset
    return MessageResponse(message="Password akun berhasil diatur ulang")


@router.get("/import/template")
async def import_template(role: str = "student", _: dict = Depends(require_superadmin)):
    wb = Workbook()
    ws = wb.active
    ws.title = "akun"
    if role == "teacher":
        ws.append(["nama", "username", "password_awal"])
        ws.append(["Bu Rani", "guru_rani", "rahasia123"])
    else:
        ws.append(["nama", "username", "password_awal", "kelas"])
        ws.append(["Contoh Siswa", "contoh_siswa", "rahasia123", "X TKJ 1"])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    name = "templat_guru.xlsx" if role == "teacher" else "templat_siswa.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={name}"},
    )


def _text(value) -> str:
    return str(value or "").strip()


def row_status(role: str, name: str, username: str, password: str, class_name: str | None,
               taken: set[str], classes: set[str]) -> str:
    """First failing rule wins; 'Valid' when every check passes."""
    if not name or not username or not password:
        return "Kolom wajib kosong"
    if not USERNAME_RE.match(username):
        return "Username tidak valid"
    if len(password) < 6:
        return "Password minimal 6 karakter"
    if username in taken:
        return "Username sudah dipakai"
    if role == "student" and class_name not in classes:
        return "Kelas belum terdaftar"
    return "Valid"


async def validate_rows(role: str, raw: list[dict]) -> list[ImportRow]:
    classes = await active_class_names()
    usernames = [_text(r.get("username")).lower() for r in raw]
    taken = {u["username"] for u in await db.users.find({"username": {"$in": usernames}}, {"username": 1}).to_list(5000)}
    rows: list[ImportRow] = []
    for item in raw:
        username = _text(item.get("username")).lower()
        name, password = _text(item.get("display_name")), _text(item.get("password"))
        class_name = _text(item.get("class_name")) or None
        status = row_status(role, name, username, password, class_name, taken, classes)
        taken.add(username)  # a later duplicate inside the same file is also "sudah dipakai"
        rows.append(ImportRow(
            row=int(item["row"]), display_name=name, username=username, password=password,
            class_name=class_name if role == "student" else None, valid=status == "Valid", status=status,
        ))
    return rows


IMPORT_COLUMNS = {"nama": "display_name", "username": "username", "password_awal": "password", "kelas": "class_name"}


def load_sheet_rows(content: bytes) -> list[tuple]:
    try:
        ws = load_workbook(io.BytesIO(content), read_only=True, data_only=True).active
        return list(ws.iter_rows(values_only=True))
    except Exception:
        raise HTTPException(status_code=400, detail="Berkas bukan Excel .xlsx yang valid")


def read_sheet(content: bytes) -> list[tuple]:
    rows = load_sheet_rows(content)
    if not rows:
        raise HTTPException(status_code=400, detail="Berkas kosong")
    return rows


def column_positions(header_row: tuple, role: str) -> dict[str, int]:
    header = [_text(h).lower() for h in header_row]
    required = ["nama", "username", "password_awal"] + (["kelas"] if role == "student" else [])
    missing = [c for c in required if c not in header]
    if missing:
        raise HTTPException(status_code=400, detail=f"Kolom wajib tidak ada: {', '.join(missing)}")
    return {c: header.index(c) for c in required}


def sheet_records(all_rows: list[tuple], positions: dict[str, int]) -> list[dict]:
    records = []
    for number, values in enumerate(all_rows[1:], start=2):
        if not values or all(v in (None, "") for v in values):
            continue
        record: dict = {"row": number, "class_name": None}
        for column, pos in positions.items():
            record[IMPORT_COLUMNS[column]] = values[pos] if pos < len(values) else None
        records.append(record)
    return records


@router.post("/import/preview", response_model=ImportPreview)
async def import_preview(role: str = Form(...), file: UploadFile = File(...), _: dict = Depends(require_superadmin)):
    if role not in {"student", "teacher"}:
        raise HTTPException(status_code=400, detail="Jenis akun tidak valid")
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Berkas maksimal 5 MB")
    all_rows = read_sheet(content)
    raw = sheet_records(all_rows, column_positions(all_rows[0], role))
    if len(raw) > 1000:
        raise HTTPException(status_code=400, detail="Maksimal 1000 baris per impor")
    rows = await validate_rows(role, raw)
    valid = sum(1 for r in rows if r.valid)
    return ImportPreview(role=role, rows=rows, valid_count=valid, invalid_count=len(rows) - valid)


@router.post("/import/commit", response_model=ImportCommitResult)
async def import_commit(input: ImportCommitInput, _: dict = Depends(require_superadmin)):
    rows = await validate_rows(input.role, [r.model_dump() for r in input.rows])
    now = datetime.now(timezone.utc)
    docs = []
    for r in rows:
        if not r.valid:
            continue
        docs.append({
            "id": str(uuid.uuid4()), "username": r.username, "display_name": r.display_name,
            "password_hash": await hash_password_async(r.password), "role": input.role,
            "class_name": r.class_name, "active": True, "created_at": now,
        })
    if docs:
        await db.users.insert_many(docs, ordered=False)
    return ImportCommitResult(created=len(docs), skipped=len(rows) - len(docs))
