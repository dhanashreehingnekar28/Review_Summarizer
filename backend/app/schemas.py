from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional


# --- Auth & Users ---
class AdminSetupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)
    new_password: str = Field(..., min_length=6, max_length=128)


class StaffCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    business_ids: List[int] = []


class StaffUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    is_active: Optional[bool] = None
    business_ids: Optional[List[int]] = None


class ProfileUpdateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)


# --- Businesses ---
class BusinessCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    business_type: str = "Hotel & Restaurant"
    description: str = ""
    response_preferences: str = ""
    default_tone: str = "Professional"
    preferred_language: str = "English"
    response_length: str = "Medium"


class BusinessUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=150)
    business_type: Optional[str] = None
    description: Optional[str] = None
    response_preferences: Optional[str] = None
    default_tone: Optional[str] = None
    preferred_language: Optional[str] = None
    response_length: Optional[str] = None


# --- Reviews ---
class ReviewCreate(BaseModel):
    external_review_id: Optional[str] = None
    business_id: Optional[int] = None
    business_name: Optional[str] = "Grand Horizon Hotel & Bistro"
    review_text: str = Field(..., min_length=1, max_length=5000)
    rating: Optional[float] = Field(None, ge=1.0, le=5.0)
    review_date: Optional[str] = None
    source_url: Optional[str] = None
    source_platform: Optional[str] = "Manual Entry"
    is_synthetic: bool = False


# --- Responses & Approvals ---
class ResponseGenerateRequest(BaseModel):
    tone: str = Field("Professional", pattern="^(Professional|Friendly|Apologetic)$")
    regenerate: bool = False


class ResponseEditRequest(BaseModel):
    edited_response: str = Field(..., min_length=5, max_length=3000)
    notes: Optional[str] = None


class ApprovalActionRequest(BaseModel):
    notes: Optional[str] = None
    rejection_reason: Optional[str] = None


# --- Settings ---
class SettingsUpdateRequest(BaseModel):
    ai_mode: Optional[str] = Field(None, pattern="^(auto|live|demo)$")
    gemini_model: Optional[str] = None
    gemini_api_key: Optional[str] = None
