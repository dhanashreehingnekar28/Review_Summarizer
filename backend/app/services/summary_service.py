import json
from typing import Dict, Any, Optional, List
from app.database import get_db
from app.services.ai_service import ai_service
from app.services.theme_service import get_theme_breakdown


def generate_and_store_summary(
    business_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        where_clauses = []
        params: List[Any] = []
        if business_id is not None:
            where_clauses.append("r.business_id = ?")
            params.append(business_id)
        if date_from:
            where_clauses.append("COALESCE(r.review_date, date(r.created_at)) >= ?")
            params.append(date_from)
        if date_to:
            where_clauses.append("COALESCE(r.review_date, date(r.created_at)) <= ?")
            params.append(date_to)

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

        total = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql}",
            params,
        ).fetchone()[0]
        pos = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql} {'AND' if where_sql else 'WHERE'} s.sentiment='Positive'",
            params,
        ).fetchone()[0]
        neg = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql} {'AND' if where_sql else 'WHERE'} s.sentiment='Negative'",
            params,
        ).fetchone()[0]
        neu = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql} {'AND' if where_sql else 'WHERE'} s.sentiment='Neutral'",
            params,
        ).fetchone()[0]
        ins = cursor.execute(
            f"SELECT COUNT(*) FROM reviews r JOIN sentiment_results s ON r.id = s.review_id {where_sql} {'AND' if where_sql else 'WHERE'} s.sentiment='Insufficient Content'",
            params,
        ).fetchone()[0]

        sample_rows = cursor.execute(
            f"""
            SELECT r.id, r.review_text, r.rating, r.business_name, COALESCE(s.sentiment, 'Neutral') AS sentiment
            FROM reviews r
            LEFT JOIN sentiment_results s ON r.id = s.review_id
            {where_sql}
            ORDER BY r.id DESC LIMIT 25
            """,
            params,
        ).fetchall()

    stats = {
        "total_reviews": total,
        "positive_reviews": pos,
        "negative_reviews": neg,
        "neutral_reviews": neu,
        "insufficient_reviews": ins,
    }
    theme_stats = get_theme_breakdown(business_id=business_id)
    sample_list = [dict(r) for r in sample_rows]
    summary = ai_service.generate_overall_summary(stats, theme_stats, sample_list)

    evidence_links = [
        {"review_id": r["id"], "sentiment": r["sentiment"], "snippet": r["review_text"][:140]}
        for r in sample_list[:6]
    ]
    summary["evidence_links"] = evidence_links

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO overall_summaries (
                business_id, executive_summary, detailed_analysis, overall_satisfaction,
                most_appreciated, common_complaints, frequent_themes,
                improvement_areas, suggested_actions, evidence_links, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                business_id,
                summary.get("executive_summary", ""),
                summary.get("detailed_analysis", ""),
                summary.get("overall_satisfaction", ""),
                json.dumps(summary.get("most_appreciated", [])),
                json.dumps(summary.get("common_complaints", [])),
                json.dumps(summary.get("frequent_themes", [])),
                json.dumps(summary.get("improvement_areas", [])),
                json.dumps(summary.get("suggested_actions", [])),
                json.dumps(evidence_links),
                1 if summary.get("is_demo") else 0,
            ),
        )
    return summary
