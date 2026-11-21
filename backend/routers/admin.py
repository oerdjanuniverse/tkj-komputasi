from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import hash_password, public_user, require_superadmin
from lib.db import db
from models.auth import CreateUserInput, MessageResponse, ResetPasswordInput
from models.content import AdminOverview, AdminUserRow


router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/overview", response_model=AdminOverview)
async def admin_overview(_: dict = Depends(require_superadmin)):
    students = await db.users.count_documents({"role": "student", "active": True})
    teachers = await db.users.count_documents({"role": "teacher", "active": True})
    classes = await db.users.distinct("class_name", {"role": "student", "active": True, "class_name": {"$ne": None}})
    materials = await db.materials.count_documents({})
    return AdminOverview(total_students=students, total_teachers=teachers, total_classes=len(classes), active_materials=materials)


@router.get("/users", response_model=list[AdminUserRow])
async def list_users(_: dict = Depends(require_superadmin)):
    users = await db.users.find({"role": {"$in": ["student", "teacher"]}, "active": True}).sort("created_at", -1).to_list(500)
    return [AdminUserRow(**public_user(user), created_at=user.get("created_at")) for user in users]


@router.post("/users", response_model=AdminUserRow)
async def create_user(input: CreateUserInput, _: dict = Depends(require_superadmin)):
    username = input.username.strip().lower()
    if await db.users.find_one({"username": username}):
        raise HTTPException(status_code=409, detail="Username sudah digunakan")
    user = {
        "id": str(uuid.uuid4()), "username": username, "display_name": input.display_name.strip(),
        "password_hash": hash_password(input.password), "role": input.role, "class_name": input.class_name,
        "active": True, "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(user)
    return AdminUserRow(**public_user(user), created_at=user["created_at"])


@router.post("/users/{user_id}/reset-password", response_model=MessageResponse)
async def reset_password(user_id: str, input: ResetPasswordInput, _: dict = Depends(require_superadmin)):
    result = await db.users.update_one({"id": user_id, "role": {"$in": ["student", "teacher"]}}, {"$set": {"password_hash": hash_password(input.new_password)}})
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan")
    return MessageResponse(message="Password akun berhasil diatur ulang")