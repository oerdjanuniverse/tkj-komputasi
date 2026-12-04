"""Login throttling, per-user AI quotas, HTTPS-aware cookies and spreadsheet-safe cells."""

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request

from lib.db import db

LOGIN_WINDOW = timedelta(minutes=15)
LOGIN_MAX_FAILURES = 5
AI_WINDOW = timedelta(hours=1)
AI_LIMITS = {"chat": 30, "teacher": 20}


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def is_https(request: Request) -> bool:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto.split(",")[0].strip() == "https"


async def ensure_login_allowed(username: str, ip: str) -> None:
    since = datetime.now(timezone.utc) - LOGIN_WINDOW
    by_user = await db.login_failures.count_documents({"username": username, "cleared": {"$ne": True}, "created_at": {"$gte": since}})
    by_ip = await db.login_failures.count_documents({"ip": ip, "cleared": {"$ne": True}, "created_at": {"$gte": since}})
    if by_user >= LOGIN_MAX_FAILURES or by_ip >= LOGIN_MAX_FAILURES * 4:
        raise HTTPException(status_code=429, detail="Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.")


async def record_login_failure(username: str, ip: str) -> None:
    await db.login_failures.insert_one({"username": username, "ip": ip, "created_at": datetime.now(timezone.utc)})


async def clear_login_failures(username: str) -> None:
    # Mark instead of delete; the TTL index removes old rows.
    await db.login_failures.update_many({"username": username, "cleared": {"$ne": True}}, {"$set": {"cleared": True}})


async def enforce_ai_quota(user_id: str, kind: str) -> None:
    """Caps AI calls per user per hour so the school's Gemini key cannot be drained."""
    now = datetime.now(timezone.utc)
    used = await db.ai_usage.count_documents({"user_id": user_id, "kind": kind, "created_at": {"$gte": now - AI_WINDOW}})
    if used >= AI_LIMITS[kind]:
        raise HTTPException(status_code=429, detail="Batas penggunaan AI tercapai. Coba lagi sekitar 1 jam lagi.")
    await db.ai_usage.insert_one({"user_id": user_id, "kind": kind, "created_at": now})


def xlsx_safe(value):
    """Neutralise spreadsheet formula injection for text cells."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value
