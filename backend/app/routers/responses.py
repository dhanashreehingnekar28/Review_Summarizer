from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, Query
from app.database import get_db
from app.schemas import ResponseGenerateRequest, ResponseEditRequest, ApprovalActionRequest
from app.services.auth_service import get_current_user, require_admin
from app.services.response_service import generate_response_for_review, generate_responses_batch
from app.services.approval_service import edit_response, submit_for_approval, admin_review_action

router = APIRouter(prefix="/api/responses", tags=["Responses & Approvals"])


@router.post("/generate/{review_id}")
def generate_single(
    review_id: int,
    payload: ResponseGenerateRequest = ResponseGenerateRequest(),
    current_user: dict = Depends(get_current_user),
):
    try:
        return generate_response_for_review(
            review_id,
            user_id=current_user["id"],
            user_name=current_user["name"],
            tone=payload.tone,
            regenerate=payload.regenerate,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/generate-batch")
def generate_batch(
    business_id: Optional[int] = Query(None),
    limit: int = 50,
    current_user: dict = Depends(get_current_user),
):
    return generate_responses_batch(
        user_id=current_user["id"],
        user_name=current_user["name"],
        business_id=business_id,
        limit=limit,
    )


@router.get("")
def list_responses(
    status: Optional[str] = None,
    business_id: Optional[int] = None,
    current_user: dict = Depends(get_current_user),
):
    allowed = current_user.get("business_ids", [])
    with get_db() as conn:
        cursor = conn.cursor()
        query = """
            SELECT gr.*, r.review_text, r.rating, r.business_id, r.business_name, r.source_platform,
                   COALESCE(s.sentiment, 'Neutral') AS sentiment, s.main_point,
                   u_cre.name AS created_by_name, u_app.name AS approved_by_name
            FROM generated_responses gr
            JOIN reviews r ON gr.review_id = r.id
            LEFT JOIN sentiment_results s ON r.id = s.review_id
            LEFT JOIN users u_cre ON gr.created_by_user_id = u_cre.id
            LEFT JOIN users u_app ON gr.approved_by_user_id = u_app.id
        """
        where_clauses = []
        params = []
        if status:
            where_clauses.append("gr.status = ?")
            params.append(status)
        if business_id is not None:
            where_clauses.append("r.business_id = ?")
            params.append(business_id)
        elif current_user["role"] != "admin":
            if not allowed:
                return {"responses": []}
            placeholders = ",".join("?" for _ in allowed)
            where_clauses.append(f"r.business_id IN ({placeholders})")
            params.extend(allowed)

        if where_clauses:
            query += " WHERE " + " AND ".join(where_clauses)
        query += " ORDER BY gr.updated_at DESC"
        rows = cursor.execute(query, params).fetchall()
        return {"responses": [dict(r) for r in rows]}


@router.put("/{response_id}/edit")
def edit_draft(
    response_id: int,
    payload: ResponseEditRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        return edit_response(
            response_id,
            payload.edited_response,
            user_id=current_user["id"],
            user_name=current_user["name"],
            notes=payload.notes,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/{response_id}/submit")
def submit_draft(
    response_id: int,
    payload: ApprovalActionRequest = ApprovalActionRequest(),
    current_user: dict = Depends(get_current_user),
):
    try:
        return submit_for_approval(
            response_id,
            user_id=current_user["id"],
            user_name=current_user["name"],
            notes=payload.notes,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/{response_id}/approve")
def approve_draft(
    response_id: int,
    payload: ApprovalActionRequest = ApprovalActionRequest(),
    current_user: dict = Depends(require_admin),
):
    try:
        return admin_review_action(response_id, "Approved", current_user, notes=payload.notes)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.post("/{response_id}/reject")
def reject_draft(
    response_id: int,
    payload: ApprovalActionRequest = ApprovalActionRequest(),
    current_user: dict = Depends(require_admin),
):
    try:
        return admin_review_action(
            response_id, "Rejected", current_user, notes=payload.notes, rejection_reason=payload.rejection_reason
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.post("/{response_id}/request-changes")
def request_changes_draft(
    response_id: int,
    payload: ApprovalActionRequest = ApprovalActionRequest(),
    current_user: dict = Depends(require_admin),
):
    try:
        return admin_review_action(
            response_id, "Changes Requested", current_user, notes=payload.notes, rejection_reason=payload.rejection_reason
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.get("/{response_id}/history")
def get_response_history(response_id: int, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM approval_history WHERE response_id = ? ORDER BY id DESC",
            (response_id,),
        ).fetchall()
        return {"history": [dict(r) for r in rows]}
