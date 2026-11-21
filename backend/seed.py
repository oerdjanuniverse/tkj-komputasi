import asyncio
from datetime import datetime, timezone
import uuid

from lib.auth import hash_password
from lib.db import client, db, ensure_indexes


MATERIALS = [
    {
        "id": "konsep-bk", "order": 1, "eyebrow": "BAGIAN 01", "title": "Konsep Berpikir Komputasional",
        "summary": "Cara berpikir sistematis untuk menyelesaikan masalah kompleks.",
        "content": "Berpikir komputasional adalah pendekatan pemecahan masalah yang sistematis. Dalam TKJ, kita mengurai masalah jaringan, mencari pola gejala, menyaring informasi penting, lalu menyusun langkah solusi yang dapat diulang.",
        "quiz_questions": [
            {"id": "q1", "prompt": "Tujuan utama berpikir komputasional adalah...", "options": ["Menghafal semua konfigurasi", "Menyelesaikan masalah secara sistematis", "Menghindari dokumentasi", "Mengganti perangkat setiap saat"], "correct_index": 1},
            {"id": "q2", "prompt": "Langkah yang baik sebelum memperbaiki jaringan adalah...", "options": ["Menganalisis masalah", "Menghapus semua konfigurasi", "Menebak penyebab", "Mematikan semua komputer"], "correct_index": 0},
        ],
    },
    {
        "id": "dekomposisi", "order": 2, "eyebrow": "BAGIAN 02", "title": "Dekomposisi",
        "summary": "Memecah masalah besar menjadi bagian kecil yang lebih mudah ditangani.",
        "content": "Dekomposisi membantu teknisi TKJ membagi gangguan jaringan menjadi komponen: koneksi fisik, alamat IP, perangkat, dan layanan. Setiap bagian diperiksa dengan urutan yang jelas sehingga masalah lebih mudah dilokalisasi.",
        "quiz_questions": [
            {"id": "q1", "prompt": "Contoh dekomposisi troubleshooting jaringan adalah...", "options": ["Memeriksa kabel, IP, dan perangkat secara terpisah", "Mengganti semua perangkat", "Menunggu masalah hilang", "Mengabaikan gejala"], "correct_index": 0},
            {"id": "q2", "prompt": "Dekomposisi membuat masalah menjadi...", "options": ["Lebih acak", "Lebih sulit diuji", "Bagian-bagian terkelola", "Tidak perlu dicatat"], "correct_index": 2},
        ],
    },
    {
        "id": "pengenalan-pola", "order": 3, "eyebrow": "BAGIAN 03", "title": "Pengenalan Pola",
        "summary": "Menemukan kemiripan atau kejadian berulang untuk mempercepat diagnosis.",
        "content": "Pola adalah kemiripan yang muncul berulang. Jika beberapa komputer gagal terhubung setelah switch tertentu mati, pola itu membantu kita memusatkan pemeriksaan. Pola harus diuji dengan data, bukan sekadar dugaan.",
        "quiz_questions": [
            {"id": "q1", "prompt": "Pengenalan pola berguna untuk...", "options": ["Mencari gejala berulang", "Menyembunyikan bukti", "Menghapus log", "Menghindari pengujian"], "correct_index": 0},
            {"id": "q2", "prompt": "Pola yang baik perlu...", "options": ["Diuji dengan data", "Selalu dipercaya", "Tidak dicatat", "Dibuat sesuka hati"], "correct_index": 0},
        ],
    },
    {
        "id": "abstraksi", "order": 4, "eyebrow": "BAGIAN 04", "title": "Abstraksi dan Algoritma",
        "summary": "Memilih informasi penting dan mengabaikan detail yang belum diperlukan.",
        "content": "Abstraksi membuat model jaringan lebih mudah dipahami. Saat menjelaskan alur koneksi, kita fokus pada perangkat, jalur, dan alamat yang relevan tanpa memenuhi diagram dengan detail yang tidak berhubungan.",
        "quiz_questions": [
            {"id": "q1", "prompt": "Abstraksi berarti...", "options": ["Memilih detail yang relevan", "Menambah semua detail", "Menghapus tujuan", "Menghindari model"], "correct_index": 0},
            {"id": "q2", "prompt": "Diagram jaringan yang abstrak sebaiknya...", "options": ["Menonjolkan komponen penting", "Memuat semua warna kabel", "Tidak punya hubungan", "Hanya berisi teks"], "correct_index": 0},
        ],
    },
    {
        "id": "algoritma", "order": 5, "eyebrow": "BAGIAN 05", "title": "Simulasi Problem Solving",
        "summary": "Menyusun langkah terurut untuk memecahkan masalah jaringan secara konsisten.",
        "content": "Algoritma adalah langkah-langkah terurut yang dapat diikuti. Contoh sederhana: cek daya perangkat, cek kabel, cek indikator link, uji alamat IP, lalu uji koneksi. Algoritma yang jelas dapat didokumentasikan dan dievaluasi.",
        "quiz_questions": [
            {"id": "q1", "prompt": "Ciri algoritma troubleshooting yang baik adalah...", "options": ["Langkahnya terurut dan dapat diulang", "Hanya berdasarkan tebakan", "Tidak memiliki tujuan", "Berubah tanpa alasan"], "correct_index": 0},
            {"id": "q2", "prompt": "Setelah mengecek kabel, langkah logis berikutnya adalah...", "options": ["Mengecek indikator link atau konfigurasi", "Menghapus semua data", "Mengganti semua PC", "Berhenti tanpa catatan"], "correct_index": 0},
        ],
    },
]


EXPLANATIONS = {
    ("konsep-bk", "q1"): "Berpikir komputasional adalah cara menyelesaikan masalah secara runtut dan sistematis, bukan menghafal atau menebak.",
    ("konsep-bk", "q2"): "Sebelum bertindak, teknisi perlu memahami masalahnya dulu supaya perbaikan tepat sasaran dan tidak merusak konfigurasi lain.",
    ("dekomposisi", "q1"): "Dekomposisi berarti memecah masalah: kabel, alamat IP, dan perangkat diperiksa satu per satu sebagai bagian terpisah.",
    ("dekomposisi", "q2"): "Dengan dipecah menjadi bagian kecil, setiap bagian lebih mudah diperiksa, diuji, dan diselesaikan.",
    ("pengenalan-pola", "q1"): "Pengenalan pola mencari gejala yang berulang, misalnya beberapa PC gagal terhubung setelah switch yang sama mati.",
    ("pengenalan-pola", "q2"): "Pola yang terlihat bisa saja kebetulan, jadi harus dibuktikan dengan data atau pengujian sebelum dipercaya.",
    ("abstraksi", "q1"): "Abstraksi berarti mengambil informasi yang penting saja dan mengabaikan detail yang tidak dibutuhkan untuk masalah itu.",
    ("abstraksi", "q2"): "Diagram yang baik menonjolkan perangkat dan jalur yang relevan supaya alur jaringan mudah dipahami.",
    ("algoritma", "q1"): "Algoritma adalah langkah terurut yang jelas, sehingga bisa diulang dan memberi hasil yang konsisten.",
    ("algoritma", "q2"): "Urutan logisnya dari lapisan fisik ke konfigurasi: setelah kabel aman, cek lampu link lalu pengaturan perangkat.",
}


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
    for material in MATERIALS:
        await db.materials.update_one({"id": material["id"]}, {"$setOnInsert": {**material, "active": True}}, upsert=True)
    # One-time: add review explanations to the seeded questions (flag stops it from refilling a teacher's edits).
    async for material in db.materials.find({"explanations_seeded": {"$ne": True}}):
        questions = [{**q, "explanation": q.get("explanation") or EXPLANATIONS.get((material["id"], q["id"]), "")} for q in material.get("quiz_questions", [])]
        await db.materials.update_one({"id": material["id"]}, {"$set": {"quiz_questions": questions, "explanations_seeded": True}})
    for name in ["X TKJ 1", "X TKJ 2"]:
        await db.classes.update_one(
            {"name": name},
            {"$setOnInsert": {"id": str(uuid.uuid5(uuid.NAMESPACE_DNS, f"kka-class:{name}")), "name": name, "academic_year": "2026/2027", "active": True, "created_at": now}},
            upsert=True,
        )


async def main() -> None:
    await seed_data()
    await ensure_indexes()
    print("Seed selesai: akun demo dan 5 materi tersedia.")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())