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
