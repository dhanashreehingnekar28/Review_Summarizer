from fastapi import APIRouter, Depends, HTTPException
from app.database import get_db
from app.schemas import StaffCreateRequest, StaffUpdateRequest
from app.services.auth_service import hash_password, require_admin

router = APIRouter(prefix="/api/users", tags=["Team Management"])


@router.get("")
def list_users(current_user: dict = Depends(require_admin)):
    with get_db() as conn:
        users = conn.execute(
            "SELECT id, name, email, role, is_active, created_at FROM users ORDER BY id ASC"
        ).fetchall()
        result = []
        for u in users:
            u_dict = dict(u)
            u_dict["is_active"] = bool(u_dict["is_active"])
            biz_rows = conn.execute(
                """
                SELECT b.id, b.name FROM business_memberships bm
                JOIN businesses b ON bm.business_id = b.id
                WHERE bm.user_id = ?
                """,
                (u["id"],),
            ).fetchall()
            u_dict["businesses"] = [dict(b) for b in biz_rows]
            u_dict["business_ids"] = [b["id"] for b in biz_rows]
            result.append(u_dict)
        return {"users": result}


@router.post("")
def create_staff(payload: StaffCreateRequest, current_user: dict = Depends(require_admin)):
    email = payload.email.strip().lower()
    with get_db() as conn:
        if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
            raise HTTPException(status_code=400, detail="Email is already registered.")
        pw_hash = hash_password(payload.password)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'staff')",
            (payload.name.strip(), email, pw_hash),
        )
        user_id = cursor.lastrowid
        for bid in payload.business_ids:
            cursor.execute(
                "INSERT OR IGNORE INTO business_memberships (user_id, business_id) VALUES (?, ?)",
                (user_id, bid),
            )
        return {"id": user_id, "name": payload.name.strip(), "email": email, "role": "staff", "business_ids": payload.business_ids}


@router.put("/{user_id}")
def update_staff(user_id: int, payload: StaffUpdateRequest, current_user: dict = Depends(require_admin)):
    with get_db() as conn:
        user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="User not found.")
        if payload.name is not None:
            conn.execute("UPDATE users SET name = ? WHERE id = ?", (payload.name.strip(), user_id))
        if payload.is_active is not None:
            if user["id"] == current_user["id"] and not payload.is_active:
                raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account.")
            conn.execute("UPDATE users SET is_active = ? WHERE id = ?", (1 if payload.is_active else 0, user_id))
        if payload.business_ids is not None:
            conn.execute("DELETE FROM business_memberships WHERE user_id = ?", (user_id,))
            for bid in payload.business_ids:
                conn.execute(
                    "INSERT OR IGNORE INTO business_memberships (user_id, business_id) VALUES (?, ?)",
                    (user_id, bid),
                )
    return {"message": "Staff account updated."}
