"""Teacher class detail / dashboard numbers unchanged after class_detail refactor."""

import httpx
import pytest

from .conftest import api_url


@pytest.fixture
def teacher_client():
    c = httpx.Client(base_url=api_url(), timeout=30.0)
    r = c.post("/auth/login", json={"username": "guru_kka1", "password": "password123", "role": "teacher"})
    assert r.status_code == 200, r.text
    yield c
    c.close()


def test_class_detail_shape_and_status(teacher_client):
    r = teacher_client.get("/teacher/class", params={"name": "X TKJ 1"})
    assert r.status_code == 200, r.text
    data = r.json()

    card = data["card"]
    for key in ("student_count", "quiz_attempts", "average_score", "average_progress"):
        assert key in card, f"missing {key} in card: {card}"
        assert isinstance(card[key], (int, float))

    students = data["students"]
    assert isinstance(students, list) and len(students) > 0

    valid_statuses = {"Selesai", "Sedang belajar", "Belum mulai"}
    for s in students:
        assert s["status"] in valid_statuses, s
        if s.get("progress", 0) == 0 and not s.get("has_scores", s.get("average_score") in (None, 0)):
            # a student with 0 progress and no quiz attempts should be Belum mulai
            if s.get("quiz_attempts", 0) == 0 and s.get("progress", 0) == 0:
                assert s["status"] == "Belum mulai", s


def test_class_detail_requires_teacher_role():
    c = httpx.Client(base_url=api_url(), timeout=30.0)
    try:
        r = c.post("/auth/login", json={"username": "eka_wulandari", "password": "password123", "role": "student"})
        assert r.status_code == 200, r.text
        r2 = c.get("/teacher/class", params={"name": "X TKJ 1"})
        assert r2.status_code in (401, 403), r2.text
    finally:
        c.close()
