from typing import Dict, Any, Optional
from app.database import get_db
from app.services.ai_service import ai_service


def generate_response_for_review(
    review_id: int,
    user_id: int,
    user_name: str,
    tone: str = "Professional",
    regenerate: bool = False,
) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        row = cursor.execute(
            """
            SELECT r.id, r.business_id, r.review_text,
                   COALESCE(s.sentiment, 'Neutral') AS sentiment,
                   COALESCE(s.main_point, '') AS main_point
            FROM reviews r
            LEFT JOIN sentiment_results s ON r.id = s.review_id
            WHERE r.id = ?
            """,
            (review_id,),
        ).fetchone()

        if not row:
            raise ValueError(f"Review {review_id} not found.")

        biz = cursor.execute("SELECT * FROM businesses WHERE id = ?", (row["business_id"],)).fetchone()
        biz_ctx = dict(biz) if biz else None

        existing = cursor.execute(
            "SELECT * FROM generated_responses WHERE review_id = ?", (review_id,)
        ).fetchone()

        if existing and not regenerate:
            return dict(existing)

        gen = ai_service.generate_response(
            row["review_text"],
            row["sentiment"],
            row["main_point"],
            tone=tone,
            business_context=biz_ctx,
        )
        resp_text = gen["response_text"]
        is_demo = 1 if gen.get("is_demo") else 0

        if existing:
            cursor.execute(
                """
                UPDATE generated_responses
                SET original_ai_response = ?,
                    current_response = ?,
                    tone = ?,
                    status = 'Draft',
                    created_by_user_id = ?,
                    is_demo = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (resp_text, resp_text, tone, user_id, is_demo, existing["id"]),
            )
            resp_id = existing["id"]
            cursor.execute(
                """
                INSERT INTO approval_history (
                    response_id, review_id, actor_user_id, actor_name,
                    action, previous_status, new_status, edited_text, notes
                ) VALUES (?, ?, ?, ?, 'REGENERATE', ?, 'Draft', ?, ?)
                """,
                (resp_id, review_id, user_id, user_name, existing["status"], resp_text, f"Regenerated ({tone} tone)"),
            )
        else:
            cursor.execute(
                """
                INSERT INTO generated_responses (
                    review_id, original_ai_response, current_response, tone,
                    status, created_by_user_id, is_demo
                ) VALUES (?, ?, ?, ?, 'Draft', ?, ?)
                """,
                (review_id, resp_text, resp_text, tone, user_id, is_demo),
            )
            resp_id = cursor.lastrowid
            cursor.execute(
                """
                INSERT INTO approval_history (
                    response_id, review_id, actor_user_id, actor_name,
                    action, previous_status, new_status, edited_text, notes
                ) VALUES (?, ?, ?, ?, 'GENERATE', NULL, 'Draft', ?, ?)
                """,
                (resp_id, review_id, user_id, user_name, resp_text, f"Initial AI draft ({tone} tone)"),
            )

        updated = cursor.execute("SELECT * FROM generated_responses WHERE id = ?", (resp_id,)).fetchone()
        return dict(updated)


def generate_responses_batch(user_id: int, user_name: str, business_id: Optional[int] = None, limit: int = 50) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        params = []
        where_sql = "WHERE gr.id IS NULL"
        if business_id is not None:
            where_sql += " AND r.business_id = ?"
            params.append(business_id)
        params.append(limit)
        rows = cursor.execute(
            f"""
            SELECT r.id
            FROM reviews r
            LEFT JOIN generated_responses gr ON r.id = gr.review_id
            {where_sql}
            LIMIT ?
            """,
            params,
        ).fetchall()

    count = 0
    for r in rows:
        generate_response_for_review(r["id"], user_id=user_id, user_name=user_name, regenerate=False)
        count += 1
    return {"generated_count": count}
