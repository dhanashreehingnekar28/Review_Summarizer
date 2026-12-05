import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, List
import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.config import get_settings
from app.database import get_db

security = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: int, role: str) -> Dict[str, str]:
    settings = get_settings()
    jti = str(uuid.uuid4())
    expires_delta = timedelta(minutes=settings.jwt_expire_minutes)
    expire_dt = datetime.now(timezone.utc) + expires_delta
    payload = {
        "sub": str(user_id),
        "role": role,
        "jti": jti,
        "exp": expire_dt,
    }
    token = jwt.encode(payload, settings.jwt_secret_key, algorithm="HS256")
    with get_db() as conn:
        conn.execute(
            "INSERT INTO sessions (user_id, token_jti, expires_at) VALUES (?, ?, ?)",
            (user_id, jti, expire_dt.isoformat()),
        )
    return {"access_token": token, "jti": jti, "expires_at": expire_dt.isoformat()}


def decode_access_token(token: str) -> Dict[str, Any]:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=["HS256"])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please log in again.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication token.")


def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Dict[str, Any]:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    payload = decode_access_token(credentials.credentials)
    user_id = int(payload["sub"])
    jti = payload.get("jti")

    with get_db() as conn:
        session = conn.execute(
            "SELECT * FROM sessions WHERE token_jti = ? AND user_id = ? AND revoked = 0",
            (jti, user_id),
        ).fetchone()
        if not session:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session has been revoked or logged out.")

        user = conn.execute("SELECT id, name, email, role, is_active, created_at FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user or not user["is_active"]:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account is inactive or not found.")

        user_dict = dict(user)
        user_dict["jti"] = jti
        if user_dict["role"] == "admin":
            biz_rows = conn.execute("SELECT id FROM businesses").fetchall()
            user_dict["business_ids"] = [r["id"] for r in biz_rows]
        else:
            biz_rows = conn.execute(
                "SELECT business_id FROM business_memberships WHERE user_id = ?", (user_id,)
            ).fetchall()
            user_dict["business_ids"] = [r["business_id"] for r in biz_rows]
        return user_dict


def require_admin(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if current_user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin privileges required.")
    return current_user


def seed_initial_admin_if_configured():
    settings = get_settings()
    if not (settings.initial_admin_email.strip() and settings.initial_admin_password.strip()):
        return
    with get_db() as conn:
        admin_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
        if admin_count == 0:
            name = settings.initial_admin_name.strip() or "Admin"
            pw_hash = hash_password(settings.initial_admin_password.strip())
            conn.execute(
                "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
                (name, settings.initial_admin_email.strip().lower(), pw_hash),
            )
