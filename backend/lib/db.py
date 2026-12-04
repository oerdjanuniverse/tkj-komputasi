"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
    "users": [IndexModel([("username", ASCENDING)], name="username_unique", unique=True)],
    "sessions": [
        IndexModel([("token", ASCENDING)], name="token_unique", unique=True),
        IndexModel([("expires_at", ASCENDING)], name="session_ttl", expireAfterSeconds=0),
    ],
    "materials": [IndexModel([("order", ASCENDING)], name="material_order")],
    "classes": [
        IndexModel([("id", ASCENDING)], name="class_id", unique=True),
        IndexModel([("name", ASCENDING), ("active", ASCENDING)], name="class_name_active"),
    ],
    "progress": [IndexModel([("user_id", ASCENDING)], name="progress_user_unique", unique=True)],
    "quiz_attempts": [
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="attempt_user_created"),
        IndexModel([("created_at", DESCENDING)], name="attempt_created"),
    ],
    "activities": [IndexModel([("created_at", DESCENDING)], name="activity_created")],
    "login_failures": [
        IndexModel([("username", ASCENDING), ("created_at", DESCENDING)], name="failure_user"),
        IndexModel([("ip", ASCENDING), ("created_at", DESCENDING)], name="failure_ip"),
        IndexModel([("created_at", ASCENDING)], name="failure_ttl", expireAfterSeconds=60 * 60),
    ],
    "ai_usage": [
        IndexModel([("user_id", ASCENDING), ("kind", ASCENDING), ("created_at", DESCENDING)], name="ai_usage_user"),
        IndexModel([("created_at", ASCENDING)], name="ai_usage_ttl", expireAfterSeconds=2 * 60 * 60),
    ],
    "chat_messages": [IndexModel([("user_id", ASCENDING), ("created_at", ASCENDING)], name="chat_user_created")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
