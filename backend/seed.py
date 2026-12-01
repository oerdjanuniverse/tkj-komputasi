import asyncio
from datetime import datetime, timezone
import uuid

from lib.auth import hash_password
import json
from pathlib import Path

BAB1_MATERIALS = json.loads((Path(__file__).parent / "lib" / "bab1_materials.json").read_text(encoding="utf-8"))
LEGACY_IDS = ["konsep-bk", "dekomposisi", "pengenalan-pola", "abstraksi", "algoritma"]
from lib.db import client, db, ensure_indexes




async def seed_data() -> None:
    """Idempotent, insert-only seed. Safe to run on every startup: never overwrites edits or revives soft-deleted rows."""
    now = datetime.now(timezone.utc)
    accounts = [
        {"username": "admin_sekolah", "display_name": "Admin Sekolah", "role": "superadmin", "class_name": None},
        {"username": "guru_kka1", "display_name": "Bu Rani · Guru KKA", "role": "teacher", "class_name": None},
        {"username": "aisyah_putri", "display_name": "Aisyah Putri", "role": "student", "class_name": "X TKJ 1"},
        {"username": "bima_pratama", "display_name": "Bima Pratama", "role": "student", "class_name": "X TKJ 1"},
        {"username": "eka_wulandari", "display_name": "Eka Wulandari", "role": "student", "class_name": "X TKJ 2"},
    ]
    for account in accounts:
        if await db.users.find_one({"username": account["username"]}, {"_id": 1}):
            continue
        user = {**account, "id": str(uuid.uuid5(uuid.NAMESPACE_DNS, f"kka-demo:{account['username']}")), "password_hash": hash_password("password123"), "active": True, "created_at": now}
        await db.users.update_one({"username": account["username"]}, {"$setOnInsert": user}, upsert=True)
    # Materials = Bab 1 "Berpikir Komputasional" of the school's KKA Kelas X book (sub-bab A-D), see lib/bab1_materials.json.
    for material in BAB1_MATERIALS:
        ids = [q["id"] for q in material["quiz_questions"]]
        await db.materials.update_one({"id": material["id"]}, {"$setOnInsert": {**material, "seeded_question_ids": ids, "active": True, "created_at": now}}, upsert=True)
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
    print("Seed selesai: akun demo dan materi Bab 1 tersedia.")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())