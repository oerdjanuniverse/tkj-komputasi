from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from lib.auth import (
    SESSION_COOKIE,
    hash_password_async,
    new_session,
    public_user,
    require_user,
    verify_password_async,
)
from lib.db import db
from models.auth import ChangePasswordInput, LoginInput, MessageResponse, UserPublic


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=UserPublic)
async def login(input: LoginInput, response: Response):
    user = await db.users.find_one({"username": input.username.strip().lower(), "active": True})
    if not user or user.get("role") != input.role or not await verify_password_async(input.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Username, password, atau peran tidak sesuai")
    token, expires_at = new_session()
    await db.sessions.insert_one({"token": token, "user_id": user["id"], "expires_at": expires_at})
    response.set_cookie(SESSION_COOKIE, token, max_age=60 * 60 * 24 * 7, httponly=True, samesite="lax", secure=False)
    return UserPublic(**public_user(user))


@router.get("/me", response_model=UserPublic)
async def me(user: dict = Depends(require_user)):
    return UserPublic(**public_user(user))


@router.post("/logout", response_model=MessageResponse)
async def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        await db.sessions.delete_one({"token": token})
    response.delete_cookie(SESSION_COOKIE)
    return MessageResponse(message="Berhasil keluar")


@router.post("/change-password", response_model=MessageResponse)
async def change_password(input: ChangePasswordInput, user: dict = Depends(require_user)):
    if not await verify_password_async(input.current_password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="Password saat ini tidak sesuai")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"password_hash": await hash_password_async(input.new_password), "updated_at": datetime.now(timezone.utc)}},
    )
    return MessageResponse(message="Password berhasil diubah")
