"""Removed endpoints are gone; quiz submit response has exact keys (no 'review')."""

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


@pytest.fixture
def student_client():
    c = httpx.Client(base_url=api_url(), timeout=30.0)
    r = c.post("/auth/login", json={"username": "eka_wulandari", "password": "password123", "role": "student"})
    assert r.status_code == 200, r.text
    yield c
    c.close()


def test_removed_teacher_images_endpoint_404(teacher_client):
    r = teacher_client.post("/teacher/images", files={"file": ("x.png", b"x", "image/png")})
    assert r.status_code == 404, r.text


def test_removed_materials_order_endpoint_404(teacher_client):
    r = teacher_client.put("/teacher/materials-order", json={})
    assert r.status_code == 404, r.text


def test_removed_hardest_endpoint_404(teacher_client):
    r = teacher_client.get("/teacher/hardest")
    assert r.status_code == 404, r.text


def test_removed_learning_images_endpoint_404(student_client):
    r = student_client.get("/learning/images/x")
    assert r.status_code == 404, r.text


def test_quiz_submit_response_keys_exact(student_client):
    materials = student_client.get("/learning/materials")
    assert materials.status_code == 200, materials.text
    mats = materials.json()
    assert len(mats) > 0
    material = mats[0]
    questions = material.get("quiz_questions", [])
    assert len(questions) > 0, "need a material with quiz questions to submit"
    # answer with first option (index 0) for every question - doesn't matter for key-shape check
    answers = {q["id"]: 0 for q in questions}

    r = student_client.post("/learning/quiz/submit", json={"material_id": material["id"], "answers": answers})
    assert r.status_code == 200, r.text
    data = r.json()
    assert set(data.keys()) == {"correct", "feedback", "material_id", "progress", "score", "total"}, data.keys()
    assert "review" not in data
