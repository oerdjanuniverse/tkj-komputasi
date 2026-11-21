import uuid
from datetime import datetime, timezone

from lib.db import db


async def log_activity(user: dict, text: str) -> None:
    """Record a student action for the teacher's 'Aktivitas terbaru' feed."""
    if user.get("role") != "student":
        return
    await db.activities.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "display_name": user["display_name"],
        "class_name": user.get("class_name"),
        "text": text,
        "created_at": datetime.now(timezone.utc),
    })


def aware(dt: datetime | None) -> datetime | None:
    return dt.replace(tzinfo=timezone.utc) if dt and dt.tzinfo is None else dt
