import json
from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from app.database import get_db
from app.services.auth_service import get_current_user, require_admin
from app.services.sentiment_service import run_sentiment_analysis
from app.services.theme_service import run_theme_grouping, get_theme_breakdown
from app.services.summary_service import generate_and_store_summary

router = APIRouter(prefix="/api/analysis", tags=["Analysis"])


def _check_biz(business_id: Optional[int], current_user: dict):
    if business_id is not None and current_user["role"] != "admin":
        if business_id not in current_user.get("business_ids", []):
            raise HTTPException(status_code=403, detail="Access denied for this business.")


@router.post("/run-all")
def run_full_analysis(
    business_id: Optional[int] = Query(None),
    reanalyze: bool = Query(False),
    current_user: dict = Depends(require_admin),
):
    sent_res = run_sentiment_analysis(business_id=business_id, reanalyze=reanalyze)
    theme_res = run_theme_grouping(business_id=business_id)
    summary_res = generate_and_store_summary(business_id=business_id)
    return {
        "sentiment": sent_res,
        "themes": theme_res,
        "summary": summary_res,
    }


@router.post("/sentiment")
def run_sentiment(
    business_id: Optional[int] = Query(None),
    reanalyze: bool = False,
    current_user: dict = Depends(require_admin),
):
    return run_sentiment_analysis(business_id=business_id, reanalyze=reanalyze)


@router.post("/themes")
def run_themes(business_id: Optional[int] = Query(None), current_user: dict = Depends(require_admin)):
    return run_theme_grouping(business_id=business_id)


@router.get("/themes")
def list_themes(business_id: Optional[int] = Query(None), current_user: dict = Depends(get_current_user)):
    _check_biz(business_id, current_user)
    allowed = None if current_user["role"] == "admin" else current_user.get("business_ids", [])
    return {"themes": get_theme_breakdown(business_id=business_id, allowed_business_ids=allowed)}


@router.post("/summary")
def run_summary(
    business_id: Optional[int] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    _check_biz(business_id, current_user)
    return generate_and_store_summary(business_id=business_id, date_from=date_from, date_to=date_to)


@router.get("/summary")
def get_latest_summary(business_id: Optional[int] = Query(None), current_user: dict = Depends(get_current_user)):
    _check_biz(business_id, current_user)
    with get_db() as conn:
        if business_id is not None:
            row = conn.execute(
                "SELECT * FROM overall_summaries WHERE business_id = ? ORDER BY id DESC LIMIT 1",
                (business_id,),
            ).fetchone()
        else:
            row = conn.execute("SELECT * FROM overall_summaries ORDER BY id DESC LIMIT 1").fetchone()
        if not row:
            return {"summary": None}
        item = dict(row)
        for field in ("most_appreciated", "common_complaints", "frequent_themes", "improvement_areas", "suggested_actions", "evidence_links"):
            item[field] = json.loads(item[field]) if item.get(field) else []
        item["is_demo"] = bool(item.get("is_demo"))
        return {"summary": item}


@router.get("/dashboard")
def get_dashboard_stats(
    business_id: Optional[int] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    data_type: str = Query("real"),
    current_user: dict = Depends(get_current_user),
):
    _check_biz(business_id, current_user)
    allowed = current_user.get("business_ids", [])

    where_clauses = []
    params = []
    if business_id is not None:
        where_clauses.append("r.business_id = ?")
        params.append(business_id)
    elif current_user["role"] != "admin":
        if not allowed:
            return {
                "total_reviews": 0, "analyzed_reviews": 0, "positive_reviews": 0,
                "negative_reviews": 0, "neutral_reviews": 0, "insufficient_reviews": 0,
                "overall_sentiment_percentage": 0.0, "most_frequent_theme": "N/A",
                "reviews_requiring_attention": 0, "pending_approvals": 0,
                "approved_responses": 0, "themes": [], "recent_reviews": [],
                "recent_complaints": [], "recent_positive": [], "recent_activity": [],
            }
        placeholders = ",".join("?" for _ in allowed)
        where_clauses.append(f"r.business_id IN ({placeholders})")
        params.extend(allowed)

    if date_from:
        where_clauses.append("COALESCE(r.review_date, date(r.created_at)) >= ?")
        params.append(date_from)
    if date_to:
        where_clauses.append("COALESCE(r.review_date, date(r.created_at)) <= ?")
        params.append(date_to)
    if data_type == "real":
        where_clauses.append("COALESCE(r.is_synthetic, 0) = 0")
    elif data_type == "synthetic":
        where_clauses.append("COALESCE(r.is_synthetic, 0) = 1")

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    with get_db() as conn:
        cursor = conn.cursor()
        total_reviews = cursor.execute(f"SELECT COUNT(*) FROM reviews r {where_sql}", params).fetchone()[0]
        analyzed_reviews = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql}",
            params,
        ).fetchone()[0]

        def count_sent(lbl: str) -> int:
            extra = "AND" if where_sql else "WHERE"
            return cursor.execute(
                f"SELECT COUNT(*) FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql} {extra} s.sentiment = ?",
                (*params, lbl),
            ).fetchone()[0]

        pos = count_sent("Positive")
        neg = count_sent("Negative")
        neu = count_sent("Neutral")
        ins = count_sent("Insufficient Content")

        extra = "AND" if where_sql else "WHERE"
        pending_approvals = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN generated_responses gr ON r.id = gr.review_id {where_sql} {extra} gr.status = 'Pending Approval'",
            params,
        ).fetchone()[0]
        approved_count = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN generated_responses gr ON r.id = gr.review_id {where_sql} {extra} gr.status = 'Approved'",
            params,
        ).fetchone()[0]

        recent_reviews = [
            dict(r)
            for r in cursor.execute(
                f"SELECT r.id, r.business_name, r.review_text, r.rating, r.review_date, r.created_at FROM reviews r {where_sql} ORDER BY r.id DESC LIMIT 5",
                params,
            ).fetchall()
        ]
        recent_complaints = [
            dict(r)
            for r in cursor.execute(
                f"SELECT r.id, r.business_name, r.review_text, r.rating FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql} {extra} s.sentiment = 'Negative' ORDER BY r.id DESC LIMIT 4",
                params,
            ).fetchall()
        ]
        recent_positive = [
            dict(r)
            for r in cursor.execute(
                f"SELECT r.id, r.business_name, r.review_text, r.rating FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql} {extra} s.sentiment = 'Positive' ORDER BY r.id DESC LIMIT 4",
                params,
            ).fetchall()
        ]
        recent_activity = [
            dict(r)
            for r in cursor.execute(
                """
                SELECT ah.*, r.business_name
                FROM approval_history ah
                JOIN reviews r ON ah.review_id = r.id
                ORDER BY ah.id DESC LIMIT 8
                """
            ).fetchall()
        ]

    themes = get_theme_breakdown(
        business_id=business_id,
        allowed_business_ids=None if current_user["role"] == "admin" else allowed,
    )
    most_frequent_theme = themes[0]["name"] if themes else "N/A"
    overall_sentiment_pct = round((pos / analyzed_reviews) * 100, 1) if analyzed_reviews > 0 else 0.0

    return {
        "total_reviews": total_reviews,
        "analyzed_reviews": analyzed_reviews,
        "positive_reviews": pos,
        "negative_reviews": neg,
        "neutral_reviews": neu,
        "insufficient_reviews": ins,
        "overall_sentiment_percentage": overall_sentiment_pct,
        "most_frequent_theme": most_frequent_theme,
        "reviews_requiring_attention": neg,
        "pending_approvals": pending_approvals,
        "approved_responses": approved_count,
        "themes": themes,
        "recent_reviews": recent_reviews,
        "recent_complaints": recent_complaints,
        "recent_positive": recent_positive,
        "recent_activity": recent_activity,
    }
