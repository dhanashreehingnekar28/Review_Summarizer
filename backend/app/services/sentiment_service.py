import json
from typing import Dict, Any, Optional
from app.database import get_db
from app.services.ai_service import ai_service


def analyze_single_review(review_id: int) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        rev = cursor.execute("SELECT id, review_text, rating FROM reviews WHERE id = ?", (review_id,)).fetchone()
        if not rev:
            raise ValueError(f"Review {review_id} not found.")
        result = ai_service.analyze_sentiment(rev["review_text"], rev["rating"])
        cursor.execute(
            """
            INSERT INTO sentiment_results (
                review_id, sentiment, confidence, keywords, main_point, explanation, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(review_id) DO UPDATE SET
                sentiment = excluded.sentiment,
                confidence = excluded.confidence,
                keywords = excluded.keywords,
                main_point = excluded.main_point,
                explanation = excluded.explanation,
                is_demo = excluded.is_demo,
                analyzed_at = CURRENT_TIMESTAMP
            """,
            (
                rev["id"],
                result["sentiment"],
                result["confidence"],
                json.dumps(result["keywords"]),
                result["main_point"],
                result["explanation"],
                1 if result.get("is_demo") else 0,
            ),
        )
        return {"review_id": rev["id"], **result}


def run_sentiment_analysis(business_id: Optional[int] = None, reanalyze: bool = False) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        params = []
        where_clauses = []
        if business_id is not None:
            where_clauses.append("r.business_id = ?")
            params.append(business_id)
        if not reanalyze:
            where_clauses.append("s.id IS NULL")

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
        reviews = cursor.execute(
            f"""
            SELECT r.id, r.review_text, r.rating
            FROM reviews r
            LEFT JOIN sentiment_results s ON r.id = s.review_id
            {where_sql}
            """,
            params,
        ).fetchall()

        analyzed_count = 0
        demo_count = 0
        for rev in reviews:
            result = ai_service.analyze_sentiment(rev["review_text"], rev["rating"])
            if result.get("is_demo"):
                demo_count += 1
            cursor.execute(
                """
                INSERT INTO sentiment_results (
                    review_id, sentiment, confidence, keywords, main_point, explanation, is_demo
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(review_id) DO UPDATE SET
                    sentiment = excluded.sentiment,
                    confidence = excluded.confidence,
                    keywords = excluded.keywords,
                    main_point = excluded.main_point,
                    explanation = excluded.explanation,
                    is_demo = excluded.is_demo,
                    analyzed_at = CURRENT_TIMESTAMP
                """,
                (
                    rev["id"],
                    result["sentiment"],
                    result["confidence"],
                    json.dumps(result["keywords"]),
                    result["main_point"],
                    result["explanation"],
                    1 if result.get("is_demo") else 0,
                ),
            )
            analyzed_count += 1

    return {
        "analyzed_count": analyzed_count,
        "is_demo": demo_count > 0 and not ai_service.is_live,
    }
