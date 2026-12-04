import asyncio
from datetime import datetime, timezone
import uuid

import logging
import os
import secrets

from lib.auth import hash_password, verify_password_async
import json
from pathlib import Path

BAB1_MATERIALS = json.loads((Path(__file__).parent / "lib" / "bab1_materials.json").read_text(encoding="utf-8"))
LEGACY_IDS = ["konsep-bk", "dekomposisi", "pengenalan-pola", "abstraksi", "algoritma"]
from lib.db import client, db, ensure_indexes




logger = logging.getLogger(__name__)
CONTENT_FORMAT = "tidy-v2"
LEGACY_ADMIN = "admin_sekolah"
# Accounts the first version seeded with one shared default password; it is retired on startup.
LEGACY_DEMO_USERNAMES = [LEGACY_ADMIN, "guru_kka1", "aisyah_putri", "bima_pratama", "eka_wulandari"]
LEGACY_DEFAULT_PASSWORD = "password123"  # only used to detect and retire the old shared password


async def seed_superadmin(now: datetime) -> None:
    """Create the Super Admin from SUPERADMIN_USERNAME/SUPERADMIN_PASSWORD only if missing; never overwrite a changed password."""
    username = os.environ.get("SUPERADMIN_USERNAME", "").strip().lower()
    password = os.environ.get("SUPERADMIN_PASSWORD", "")
    if not username or not password:
        logger.warning("SUPERADMIN_USERNAME/SUPERADMIN_PASSWORD not set; Super Admin not seeded")
        return
    if await db.users.find_one({"username": username}, {"_id": 1}):
        return
    fields = {"username": username, "display_name": "Super Admin", "password_hash": hash_password(password), "updated_at": now}
    legacy = await db.users.find_one({"username": LEGACY_ADMIN, "role": "superadmin"})
    if legacy:  # one-time rename of the old demo admin, keeping its id
        await db.users.update_one({"id": legacy["id"]}, {"$set": fields})
        await db.sessions.delete_many({"user_id": legacy["id"]})
        return
    await db.users.insert_one({**fields, "id": str(uuid.uuid4()), "role": "superadmin", "class_name": None, "active": True, "created_at": now})


async def retire_default_passwords() -> None:
    """Old demo accounts still on the shared default password get a random one; Super Admin can reset them."""
    async for user in db.users.find({"username": {"$in": LEGACY_DEMO_USERNAMES}}):
        if await verify_password_async(LEGACY_DEFAULT_PASSWORD, user["password_hash"]):
            await db.users.update_one({"id": user["id"]}, {"$set": {"password_hash": hash_password(secrets.token_urlsafe(18))}})
            await db.sessions.delete_many({"user_id": user["id"]})


async def seed_data() -> None:
    """Idempotent, insert-only seed. Safe to run on every startup: never overwrites edits or revives soft-deleted rows."""
    now = datetime.now(timezone.utc)
    await seed_superadmin(now)
    await retire_default_passwords()
    # Materials = Bab 1 "Berpikir Komputasional" of the school's KKA Kelas X book (sub-bab A-D), see lib/bab1_materials.json.
    for material in BAB1_MATERIALS:
        ids = [q["id"] for q in material["quiz_questions"]]
        await db.materials.update_one({"id": material["id"]}, {"$setOnInsert": {**material, "seeded_question_ids": ids, "content_format": CONTENT_FORMAT, "active": True, "created_at": now}}, upsert=True)
        # Tidied (formatted) book text replaces the old raw extraction once, unless a teacher has edited the section.
        await db.materials.update_one({"id": material["id"], "content_format": {"$ne": CONTENT_FORMAT}, "updated_at": {"$exists": False}},
                                      {"$set": {"content": material["content"], "summary": material["summary"], "content_format": CONTENT_FORMAT}})
        # Questions added to the book set later are pushed once to existing rows; teacher deletions are not undone.
        for q in material["quiz_questions"]:
            await db.materials.update_one({"id": material["id"], "seeded_question_ids": {"$ne": q["id"]}},
                                          {"$push": {"quiz_questions": q, "seeded_question_ids": q["id"]}})
    # Earlier generic sections are outside Bab 1: retire them (soft delete, recoverable).
    await db.materials.update_many({"id": {"$in": LEGACY_IDS}, "active": {"$ne": False}}, {"$set": {"active": False, "deleted_at": now}})
    for name in ["X TKJ 1", "X TKJ 2"]:
        await db.classes.update_one(
            {"name": name},
            {"$setOnInsert": {"id": str(uuid.uuid5(uuid.NAMESPACE_DNS, f"kka-class:{name}")), "name": name, "academic_year": "2026/2027", "active": True, "created_at": now}},
            upsert=True,
        )


async def main() -> None:
    await seed_data()
    await ensure_indexes()
    print("Seed selesai: Super Admin dan materi Bab 1 tersedia.")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())