from fastapi import APIRouter, Depends, HTTPException
from app.database import get_db
from app.schemas import BusinessCreateRequest, BusinessUpdateRequest
from app.services.auth_service import get_current_user, require_admin

router = APIRouter(prefix="/api/businesses", tags=["Businesses"])


@router.get("")
def list_businesses(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        if current_user["role"] == "admin":
            rows = conn.execute("SELECT * FROM businesses ORDER BY id ASC").fetchall()
        else:
            biz_ids = current_user.get("business_ids", [])
            if not biz_ids:
                return {"businesses": []}
            placeholders = ",".join("?" for _ in biz_ids)
            rows = conn.execute(
                f"SELECT * FROM businesses WHERE id IN ({placeholders}) ORDER BY id ASC",
                biz_ids,
            ).fetchall()
        return {"businesses": [dict(r) for r in rows]}


@router.post("")
def create_business(payload: BusinessCreateRequest, current_user: dict = Depends(require_admin)):
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM businesses WHERE name = ?", (payload.name.strip(),)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="A business with this name already exists.")
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO businesses (
                name, business_type, description, response_preferences,
                default_tone, preferred_language, response_length
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.name.strip(),
                payload.business_type,
                payload.description,
                payload.response_preferences,
                payload.default_tone,
                payload.preferred_language,
                payload.response_length,
            ),
        )
        new_id = cursor.lastrowid
        row = cursor.execute("SELECT * FROM businesses WHERE id = ?", (new_id,)).fetchone()
        return dict(row)


@router.put("/{business_id}")
def update_business(business_id: int, payload: BusinessUpdateRequest, current_user: dict = Depends(require_admin)):
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM businesses WHERE id = ?", (business_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Business not found.")
        updates = {}
        for field in ("name", "business_type", "description", "response_preferences", "default_tone", "preferred_language", "response_length"):
            val = getattr(payload, field)
            if val is not None:
                updates[field] = val.strip() if isinstance(val, str) else val
        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates)
            conn.execute(f"UPDATE businesses SET {set_clause} WHERE id = ?", (*updates.values(), business_id))
        row = conn.execute("SELECT * FROM businesses WHERE id = ?", (business_id,)).fetchone()
        return dict(row)


@router.delete("/{business_id}/data")
def delete_business_data(business_id: int, current_user: dict = Depends(require_admin)):
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM businesses WHERE id = ?", (business_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Business not found.")
        conn.execute("DELETE FROM reviews WHERE business_id = ?", (business_id,))
        conn.execute("DELETE FROM themes WHERE business_id = ?", (business_id,))
        conn.execute("DELETE FROM overall_summaries WHERE business_id = ?", (business_id,))
    return {"message": "All review and analysis data for this business has been deleted."}
