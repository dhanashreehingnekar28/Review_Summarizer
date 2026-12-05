from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_db
from app.schemas import (
    AdminSetupRequest,
    LoginRequest,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ProfileUpdateRequest,
)
from app.services.auth_service import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.get("/setup-status")
def get_setup_status():
    with get_db() as conn:
        admin_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
        return {"needs_admin_setup": admin_count == 0}


@router.post("/setup-admin")
def setup_initial_admin(payload: AdminSetupRequest):
    with get_db() as conn:
        admin_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
        if admin_count > 0:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Initial admin is already configured. Public admin registration is disabled.",
            )
        email = payload.email.strip().lower()
        pw_hash = hash_password(payload.password)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
            (payload.name.strip(), email, pw_hash),
        )
        user_id = cursor.lastrowid

    token_info = create_access_token(user_id, "admin")
    return {
        "access_token": token_info["access_token"],
        "token_type": "bearer",
        "expires_at": token_info["expires_at"],
        "user": {"id": user_id, "name": payload.name.strip(), "email": email, "role": "admin"},
    }


@router.post("/login")
def login(payload: LoginRequest):
    email = payload.email.strip().lower()
    with get_db() as conn:
        user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not user or not verify_password(payload.password, user["password_hash"]):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
        if not user["is_active"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated. Contact your admin.")

    token_info = create_access_token(user["id"], user["role"])
    return {
        "access_token": token_info["access_token"],
        "token_type": "bearer",
        "expires_at": token_info["expires_at"],
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
        },
    }


@router.post("/logout")
def logout(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        conn.execute("UPDATE sessions SET revoked = 1 WHERE token_jti = ?", (current_user["jti"],))
    return {"message": "Logged out successfully."}


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}


@router.put("/profile")
def update_profile(payload: ProfileUpdateRequest, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        conn.execute("UPDATE users SET name = ? WHERE id = ?", (payload.name.strip(), current_user["id"]))
    return {"message": "Profile updated.", "name": payload.name.strip()}


@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        user = conn.execute("SELECT password_hash FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        if not verify_password(payload.current_password, user["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect.")
        new_hash = hash_password(payload.new_password)
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, current_user["id"]))
    return {"message": "Password changed successfully."}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest):
    email = payload.email.strip().lower()
    with get_db() as conn:
        user = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="No account found with that email.")
        new_hash = hash_password(payload.new_password)
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, user["id"]))
        conn.execute("UPDATE sessions SET revoked = 1 WHERE user_id = ?", (user["id"],))
    return {"message": "Password reset successfully. Please log in with your new password."}


@router.get("/sessions")
def list_active_sessions(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT id, token_jti, expires_at, created_at, revoked FROM sessions WHERE user_id = ? AND revoked = 0 ORDER BY id DESC",
            (current_user["id"],),
        ).fetchall()
        return {"sessions": [dict(r) for r in rows]}
