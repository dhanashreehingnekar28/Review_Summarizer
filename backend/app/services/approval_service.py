from typing import Dict, Any, Optional
from app.database import get_db


def edit_response(
    response_id: int,
    edited_text: str,
    user_id: int,
    user_name: str,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        existing = cursor.execute("SELECT * FROM generated_responses WHERE id = ?", (response_id,)).fetchone()
        if not existing:
            raise ValueError(f"Response {response_id} not found.")

        cursor.execute(
            """
            UPDATE generated_responses
            SET current_response = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (edited_text.strip(), response_id),
        )
        cursor.execute(
            """
            INSERT INTO approval_history (
                response_id, review_id, actor_user_id, actor_name,
                action, previous_status, new_status, edited_text, notes
            ) VALUES (?, ?, ?, ?, 'EDIT', ?, ?, ?, ?)
            """,
            (
                response_id,
                existing["review_id"],
                user_id,
                user_name,
                existing["status"],
                existing["status"],
                edited_text.strip(),
                notes or "Edited response draft",
            ),
        )
        updated = cursor.execute("SELECT * FROM generated_responses WHERE id = ?", (response_id,)).fetchone()
        return dict(updated)


def submit_for_approval(
    response_id: int,
    user_id: int,
    user_name: str,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        existing = cursor.execute("SELECT * FROM generated_responses WHERE id = ?", (response_id,)).fetchone()
        if not existing:
            raise ValueError(f"Response {response_id} not found.")

        cursor.execute(
            """
            UPDATE generated_responses
            SET status = 'Pending Approval', created_by_user_id = COALESCE(created_by_user_id, ?), updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (user_id, response_id),
        )
        cursor.execute(
            """
            INSERT INTO approval_history (
                response_id, review_id, actor_user_id, actor_name,
                action, previous_status, new_status, edited_text, notes
            ) VALUES (?, ?, ?, ?, 'SUBMIT', ?, 'Pending Approval', ?, ?)
            """,
            (
                response_id,
                existing["review_id"],
                user_id,
                user_name,
                existing["status"],
                existing["current_response"],
                notes or "Submitted for admin approval",
            ),
        )
        updated = cursor.execute("SELECT * FROM generated_responses WHERE id = ?", (response_id,)).fetchone()
        return dict(updated)


def admin_review_action(
    response_id: int,
    new_status: str,
    admin_user: Dict[str, Any],
    notes: Optional[str] = None,
    rejection_reason: Optional[str] = None,
) -> Dict[str, Any]:
    if new_status not in ("Approved", "Rejected", "Changes Requested"):
        raise ValueError("Invalid status.")
    if admin_user["role"] != "admin":
        raise PermissionError("Only admins can approve, reject, or request changes.")

    with get_db() as conn:
        cursor = conn.cursor()
        existing = cursor.execute("SELECT * FROM generated_responses WHERE id = ?", (response_id,)).fetchone()
        if not existing:
            raise ValueError(f"Response {response_id} not found.")

        if new_status == "Approved":
            cursor.execute(
                """
                UPDATE generated_responses
                SET status = 'Approved', approved_by_user_id = ?, approved_at = CURRENT_TIMESTAMP,
                    rejection_reason = NULL, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (admin_user["id"], response_id),
            )
            action = "APPROVE"
        elif new_status == "Rejected":
            cursor.execute(
                """
                UPDATE generated_responses
                SET status = 'Rejected', rejection_reason = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (rejection_reason or notes or "Rejected by admin", response_id),
            )
            action = "REJECT"
        else:
            cursor.execute(
                """
                UPDATE generated_responses
                SET status = 'Changes Requested', rejection_reason = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (rejection_reason or notes or "Changes requested by admin", response_id),
            )
            action = "REQUEST_CHANGES"

        cursor.execute(
            """
            INSERT INTO approval_history (
                response_id, review_id, actor_user_id, actor_name,
                action, previous_status, new_status, edited_text, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                response_id,
                existing["review_id"],
                admin_user["id"],
                admin_user["name"],
                action,
                existing["status"],
                new_status,
                existing["current_response"],
                rejection_reason or notes or f"Admin {action.lower()}",
            ),
        )
        updated = cursor.execute("SELECT * FROM generated_responses WHERE id = ?", (response_id,)).fetchone()
        return dict(updated)
