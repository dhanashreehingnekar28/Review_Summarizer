import csv
import io
import json
import os
from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Query, Depends
from fastapi.responses import FileResponse, StreamingResponse
from app.database import get_db
from app.schemas import ReviewCreate
from app.services.auth_service import get_current_user, require_admin
from app.services.upload_service import parse_and_store_file
from app.services.sentiment_service import analyze_single_review

router = APIRouter(prefix="/api/reviews", tags=["Reviews"])

SAMPLE_CSV_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "data",
    "sample_reviews_100.csv",
)


def _check_business_access(business_id: int, current_user: dict):
    if current_user["role"] != "admin" and business_id not in current_user.get("business_ids", []):
        raise HTTPException(status_code=403, detail="You do not have access to this business.")


@router.post("/upload")
async def upload_reviews(
    file: UploadFile = File(...),
    business_id: int = Form(1),
    current_user: dict = Depends(require_admin),
):
    try:
        content = await file.read()
        result = parse_and_store_file(
            content,
            file.filename or "",
            business_id=business_id,
            uploaded_by=current_user["id"],
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected upload error: {str(e)}")


@router.post("/manual")
def create_manual_review(payload: ReviewCreate, current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        cursor = conn.cursor()
        biz_id = payload.business_id
        if biz_id is None:
            first_biz = conn.execute("SELECT id, name FROM businesses ORDER BY id ASC LIMIT 1").fetchone()
            biz_id = first_biz["id"] if first_biz else 1
            biz_name = first_biz["name"] if first_biz else payload.business_name
        else:
            _check_business_access(biz_id, current_user)
            biz = conn.execute("SELECT name FROM businesses WHERE id = ?", (biz_id,)).fetchone()
            if not biz:
                raise HTTPException(status_code=404, detail="Business not found.")
            biz_name = biz["name"]

        cursor.execute(
            """
            INSERT INTO reviews (
                external_review_id, business_id, business_name, review_text, rating,
                review_date, source_url, source_platform, is_synthetic, uploaded_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.external_review_id,
                biz_id,
                biz_name,
                payload.review_text.strip(),
                payload.rating,
                payload.review_date,
                payload.source_url,
                payload.source_platform or "Manual Entry",
                1 if payload.is_synthetic else 0,
                current_user["id"],
            ),
        )
        new_id = cursor.lastrowid
        row = cursor.execute("SELECT * FROM reviews WHERE id = ?", (new_id,)).fetchone()
        return dict(row)


@router.get("/sample-csv")
def download_sample_csv():
    if not os.path.exists(SAMPLE_CSV_PATH):
        raise HTTPException(status_code=404, detail="Sample CSV file not found.")
    return FileResponse(
        SAMPLE_CSV_PATH,
        media_type="text/csv",
        filename="guestbook_sample_reviews_100.csv",
    )


@router.get("/export")
def export_reviews_csv(
    business_id: Optional[int] = Query(None),
    current_user: dict = Depends(require_admin),
):
    with get_db() as conn:
        query = """
            SELECT r.id, r.business_name, r.review_text, r.rating, r.review_date,
                   r.source_platform, s.sentiment, s.main_point, gr.status AS approval_status
            FROM reviews r
            LEFT JOIN sentiment_results s ON r.id = s.review_id
            LEFT JOIN generated_responses gr ON r.id = gr.review_id
        """
        params = []
        if business_id is not None:
            query += " WHERE r.business_id = ?"
            params.append(business_id)
        query += " ORDER BY r.id DESC"
        rows = conn.execute(query, params).fetchall()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Business", "Review Text", "Rating", "Date", "Platform", "Sentiment", "Main Point", "Approval Status"])
    for r in rows:
        writer.writerow([r["id"], r["business_name"], r["review_text"], r["rating"], r["review_date"], r["source_platform"], r["sentiment"], r["main_point"], r["approval_status"]])

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=guestbook_reviews_export.csv"},
    )


@router.post("/{review_id}/reanalyze")
def reanalyze_single_review(review_id: int, current_user: dict = Depends(get_current_user)):
    try:
        return analyze_single_review(review_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("")
def list_reviews(
    business_id: Optional[int] = Query(None),
    sentiment: Optional[str] = Query(None),
    theme: Optional[str] = Query(None),
    rating: Optional[float] = Query(None),
    approval_status: Optional[str] = Query(None),
    analysis_status: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    data_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    allowed_biz = current_user.get("business_ids", [])
    if business_id is not None:
        _check_business_access(business_id, current_user)

    with get_db() as conn:
        cursor = conn.cursor()
        rows = cursor.execute(
            """
            SELECT
                r.*,
                s.sentiment,
                s.confidence,
                s.keywords,
                s.main_point,
                s.explanation,
                s.is_demo AS sentiment_is_demo,
                gr.id AS response_id,
                gr.original_ai_response,
                gr.current_response,
                gr.tone AS response_tone,
                gr.status AS approval_status,
                gr.rejection_reason,
                gr.is_demo AS response_is_demo
            FROM reviews r
            LEFT JOIN sentiment_results s ON r.id = s.review_id
            LEFT JOIN generated_responses gr ON r.id = gr.review_id
            ORDER BY r.id DESC
            """
        ).fetchall()

        results = []
        for row in rows:
            item = dict(row)
            if current_user["role"] != "admin" and item.get("business_id") not in allowed_biz:
                continue
            if business_id is not None and item.get("business_id") != business_id:
                continue

            item["keywords"] = json.loads(item["keywords"]) if item.get("keywords") else []
            t_rows = cursor.execute(
                """
                SELECT t.name FROM review_themes rt
                JOIN themes t ON rt.theme_id = t.id
                WHERE rt.review_id = ?
                """,
                (item["id"],),
            ).fetchall()
            item["themes"] = [tr["name"] for tr in t_rows]

            if sentiment and item.get("sentiment") != sentiment:
                continue
            if theme and theme not in item["themes"]:
                continue
            if rating is not None and item.get("rating") != rating:
                continue
            if approval_status and item.get("approval_status") != approval_status:
                continue
            if analysis_status == "analyzed" and not item.get("sentiment"):
                continue
            if analysis_status == "unanalyzed" and item.get("sentiment"):
                continue
            rev_d = item.get("review_date") or (item.get("created_at") or "")[:10]
            if date_from and rev_d and rev_d < date_from:
                continue
            if date_to and rev_d and rev_d > date_to:
                continue
            if data_type == "real" and item.get("is_synthetic"):
                continue
            if data_type == "synthetic" and not item.get("is_synthetic"):
                continue
            if search:
                q = search.lower()
                if q not in item["review_text"].lower() and q not in (item.get("business_name") or "").lower():
                    continue
            results.append(item)

        return {"total": len(results), "reviews": results}


@router.delete("/all")
def clear_all_reviews(current_user: dict = Depends(require_admin)):
    with get_db() as conn:
        conn.execute("DELETE FROM reviews")
        conn.execute("DELETE FROM themes")
        conn.execute("DELETE FROM overall_summaries")
    return {"message": "All reviews and analysis data cleared."}
