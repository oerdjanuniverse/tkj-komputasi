"""Backend refactors keep behavior (chat.message, build_recap, pdf/excel helpers)."""

import io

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
def superadmin_client():
    c = httpx.Client(base_url=api_url(), timeout=30.0)
    r = c.post("/auth/login", json={"username": "admin_sekolah", "password": "password123", "role": "superadmin"})
    assert r.status_code == 200, r.text
    yield c
    c.close()


def test_recap_all_classes_has_bab1_materials_and_attempt_ids(teacher_client):
    r = teacher_client.get("/teacher/recap", params={"class_name": "all"})
    assert r.status_code == 200, r.text
    data = r.json()
    material_ids = {m["id"] for m in data["materials"]}
    assert material_ids == {"bab1-a", "bab1-b", "bab1-c", "bab1-d"}, material_ids
    assert isinstance(data["rows"], list)
    for a in data["attempts"]:
        assert "id" in a and a["id"], f"attempt missing id: {a}"


def test_pdf_text_rejects_non_pdf(teacher_client):
    files = {"file": ("not-a-pdf.txt", io.BytesIO(b"hello world"), "text/plain")}
    r = teacher_client.post("/teacher/materials/pdf-text", files=files)
    assert r.status_code == 400, r.text
    assert "Berkas harus berformat PDF" in r.text


def test_import_preview_rejects_non_xlsx(superadmin_client):
    files = {"file": ("not-excel.txt", io.BytesIO(b"hello world"), "text/plain")}
    r = superadmin_client.post("/admin/import/preview", data={"role": "student"}, files=files)
    assert r.status_code == 400, r.text
    assert "Berkas bukan Excel .xlsx yang valid" in r.text


def test_chat_message_forbidden_for_superadmin(superadmin_client):
    r = superadmin_client.post("/chat/message", json={"message": "halo"})
    assert r.status_code == 403, r.text
