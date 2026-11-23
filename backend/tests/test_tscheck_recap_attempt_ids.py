"""Rekap Nilai 'Semua percobaan' rows keyed by attempt id; Excel has 2 sheets."""

import io

import httpx
import pytest
from openpyxl import load_workbook

from .conftest import api_url


@pytest.fixture
def teacher_client():
    c = httpx.Client(base_url=api_url(), timeout=30.0)
    r = c.post("/auth/login", json={"username": "guru_kka1", "password": "password123", "role": "teacher"})
    assert r.status_code == 200, r.text
    yield c
    c.close()


def test_recap_attempts_have_ids(teacher_client):
    r = teacher_client.get("/teacher/recap")
    assert r.status_code == 200, r.text
    data = r.json()
    assert "attempts" in data
    attempts = data["attempts"]
    assert isinstance(attempts, list) and len(attempts) > 0
    for a in attempts:
        assert "id" in a and a["id"], f"attempt missing id: {a}"


def test_recap_xlsx_has_two_sheets(teacher_client):
    r = teacher_client.get("/teacher/recap.xlsx")
    assert r.status_code == 200, r.text
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["Nilai terbaik", "Semua percobaan"], wb.sheetnames
