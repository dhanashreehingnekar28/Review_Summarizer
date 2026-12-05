from fastapi import APIRouter, Depends
from app.config import get_settings
from app.schemas import SettingsUpdateRequest
from app.services.auth_service import get_current_user, require_admin
from app.services.ai_service import ai_service

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
def get_app_settings(current_user: dict = Depends(get_current_user)):
    s = get_settings()
    return {
        "ai_mode": s.ai_mode,
        "is_live_ai": s.is_live_ai,
        "gemini_model": s.gemini_model,
        "has_api_key": bool(s.gemini_api_key.strip()),
    }


@router.put("")
def update_app_settings(payload: SettingsUpdateRequest, current_user: dict = Depends(require_admin)):
    s = get_settings()
    if payload.ai_mode is not None:
        s.ai_mode = payload.ai_mode
    if payload.gemini_model is not None and payload.gemini_model.strip():
        s.gemini_model = payload.gemini_model.strip()
    if payload.gemini_api_key is not None:
        s.gemini_api_key = payload.gemini_api_key.strip()
        ai_service.reset_client()
    return {
        "ai_mode": s.ai_mode,
        "is_live_ai": s.is_live_ai,
        "gemini_model": s.gemini_model,
        "has_api_key": bool(s.gemini_api_key.strip()),
    }


@router.post("/test-connection")
def test_ai_connection(current_user: dict = Depends(require_admin)):
    return ai_service.test_connection()


@router.get("/ai-status")
def get_ai_status(current_user: dict = Depends(get_current_user)):
    s = get_settings()
    has_key = bool(s.gemini_api_key.strip())

    if not has_key and s.ai_mode != "demo":
        return {
            "status": "disconnected",
            "label": "AI Disconnected",
            "tooltip": "No AI provider API key is configured. Add GEMINI_API_KEY in Settings or .env.",
            "provider": "None",
        }

    if s.ai_mode == "demo":
        return {
            "status": "fallback",
            "label": "Fallback Mode",
            "tooltip": "AI is running in local Fallback Mode. Results are deterministic and not LLM-generated.",
            "provider": "Fallback",
        }

    conn = ai_service.test_connection()
    if conn.get("ok"):
        return {
            "status": "active",
            "label": "AI Mode Active",
            "tooltip": f"Connected to Gemini ({s.gemini_model}). Live LLM processing is active.",
            "provider": "Gemini",
        }

    return {
        "status": "fallback",
        "label": "Fallback Mode",
        "tooltip": f"AI provider connection failed ({conn.get('message', 'error')}). Using local Fallback Mode.",
        "provider": "Fallback",
    }
