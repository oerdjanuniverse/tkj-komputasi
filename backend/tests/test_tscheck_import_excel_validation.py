"""Super Admin Impor dari Excel validation (validate_rows/import_preview split)."""

import io

import httpx
import pytest
from openpyxl import Workbook

from .conftest import api_url


@pytest.fixture
def admin_client():
    c = httpx.Client(base_url=api_url(), timeout=30.0)
    r = c.post("/auth/login", json={"username": "admin_sekolah", "password": "password123", "role": "superadmin"})
    assert r.status_code == 200, r.text
    yield c
    c.close()


EXPECTED_STATUSES = {
    3: "Kolom wajib kosong",
    4: "Username tidak valid",
    5: "Password minimal 6 karakter",
    6: "Username sudah dipakai",
    8: "Username sudah dipakai",
    9: "Kelas belum terdaftar",
}


def test_rules_xlsx_preview_statuses(admin_client):
    with open("/tmp/rules.xlsx", "rb") as f:
        content = f.read()
    r = admin_client.post(
        "/admin/import/preview",
        data={"role": "student"},
        files={"file": ("rules.xlsx", content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["valid_count"] == 2, data
    assert data["invalid_count"] == 6, data

    rows_by_num = {row["row"]: row for row in data["rows"]}
    for row_num, expected_status in EXPECTED_STATUSES.items():
        assert row_num in rows_by_num, f"row {row_num} missing: {rows_by_num.keys()}"
        row = rows_by_num[row_num]
        assert not row["valid"], row
        assert row["status"] == expected_status, f"row {row_num}: expected {expected_status!r} got {row['status']!r}"


def test_import_preview_missing_columns_returns_400(admin_client):
    wb = Workbook()
    ws = wb.active
    ws.append(["nama", "username"])  # missing password_awal, kelas
    ws.append(["Test Tscheck", "tscheck_missing_cols"])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    r = admin_client.post(
        "/admin/import/preview",
        data={"role": "student"},
        files={"file": ("missing.xlsx", buf.read(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert r.status_code == 400, r.text
    assert "Kolom wajib tidak ada" in r.json()["detail"], r.text
