"""Gemini access with the school's own Google AI Studio key (GEMINI_API_KEY in backend/.env)."""
import os

from emergentintegrations.llm.chat import LlmChat

GEMINI_MODEL = "gemini-3-flash-preview"


def gemini_key() -> str:
    return os.getenv("GEMINI_API_KEY", "").strip()


def gemini_chat(session_id: str, system_message: str) -> LlmChat:
    return LlmChat(api_key=gemini_key(), session_id=session_id, system_message=system_message).with_model("gemini", GEMINI_MODEL)


def friendly_llm_error(exc: Exception) -> str:
    """Map provider failures to a message a student/teacher can act on."""
    text = str(exc).lower()
    if "429" in text or "quota" in text or "rate" in text or "resource_exhausted" in text:
        return "Kuota API Gemini sekolah sedang habis atau terlalu banyak permintaan. Coba lagi beberapa saat lagi."
    if "api key" in text or "api_key" in text or "permission" in text or "401" in text or "403" in text or "invalid" in text:
        return "API key Gemini sekolah tidak valid atau belum aktif. Hubungi admin untuk memeriksanya."
    return "Maaf, asisten sedang sibuk. Tetap gunakan materi KKA Berpikir Komputasional yang tersedia dan coba lagi sebentar."


from pathlib import Path

# Grounding source: Bab 1 "Berpikir Komputasional" from the school's KKA Kelas X book (sub-bab A-D + uji kompetensi).
BAB1_SOURCE = (Path(__file__).parent / "bab1_source.txt").read_text(encoding="utf-8")

GROUNDING_RULES = (
    "SUMBER RESMI: Buku KKA Kelas X, BAB 1 Berpikir Komputasional, dengan sub-bab: "
    "A. Penerapan Berpikir Komputasional dalam Penyelesaian Masalah Sehari-hari; B. Analisis Masalah; "
    "C. Simulasi Penyelesaian Masalah dengan Berpikir Komputasional; D. Integrasi Menggunakan Kecerdasan Artifisial dalam Berpikir Komputasional. "
    "Gunakan HANYA informasi dari TEKS SUMBER di bawah. Jangan menambah fakta, istilah, atau contoh yang tidak ada di sumber. "
    "Jika jawabannya tidak ada di sumber atau di luar Bab 1, katakan dengan sopan bahwa hal itu tidak dibahas di Bab 1 Berpikir Komputasional. "
    "Bila relevan, sebutkan sub-bab asalnya (A/B/C/D).\n\n=== TEKS SUMBER BAB 1 ===\n" + BAB1_SOURCE + "\n=== AKHIR TEKS SUMBER ===\n"
)
