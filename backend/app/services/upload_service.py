import io
import pandas as pd
from typing import Dict, Any, List
from app.database import get_db

ALLOWED_EXTENSIONS = (".csv", ".xlsx")
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB

COLUMN_ALIASES = {
    "external_review_id": ["review id", "review_id", "id", "external_review_id"],
    "business_name": ["hotel or restaurant name", "business_name", "hotel_name", "restaurant_name", "business", "property"],
    "review_text": ["review text", "review_text", "text", "review", "comment", "feedback", "content"],
    "rating": ["rating", "stars", "score", "star_rating"],
    "review_date": ["review date", "review_date", "date", "created_at", "timestamp"],
    "source_url": ["source url", "source_url", "url", "link"],
    "source_platform": ["source platform", "source_platform", "platform", "source"],
    "is_synthetic": ["data type", "data_type", "is_synthetic", "synthetic"],
}


def _normalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    col_map = {}
    lower_cols = {str(c).strip().lower(): c for c in df.columns}
    for target, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in lower_cols:
                col_map[lower_cols[alias]] = target
                break
    return df.rename(columns=col_map)


def parse_and_store_file(
    file_bytes: bytes,
    filename: str,
    business_id: int,
    uploaded_by: int,
) -> Dict[str, Any]:
    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        raise ValueError("File exceeds maximum allowed size of 10 MB.")

    lower_name = (filename or "").lower()
    if not lower_name.endswith(ALLOWED_EXTENSIONS):
        raise ValueError("Invalid file format. Only .csv and .xlsx files are supported.")

    try:
        if lower_name.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(file_bytes))
        else:
            df = pd.read_excel(io.BytesIO(file_bytes))
    except Exception as e:
        raise ValueError(f"Failed to parse file: {str(e)}")

    if df.empty:
        raise ValueError("Uploaded file is empty.")

    df = _normalize_columns(df)
    if "review_text" not in df.columns:
        raise ValueError(
            "Mandatory column 'Review Text' (or 'review_text') not found. "
            f"Found columns: {list(df.columns)}"
        )

    total_rows = len(df)
    rejected_rows: List[Dict[str, Any]] = []
    valid_rows: List[Dict[str, Any]] = []

    with get_db() as conn:
        biz = conn.execute("SELECT id, name FROM businesses WHERE id = ?", (business_id,)).fetchone()
        if not biz:
            raise ValueError("Selected business not found.")
        biz_name = biz["name"]

        existing_texts = {
            row["review_text"].strip().lower()
            for row in conn.execute(
                "SELECT review_text FROM reviews WHERE business_id = ?", (business_id,)
            ).fetchall()
        }

        seen_in_file = set()
        for idx, row in df.iterrows():
            raw_text = row.get("review_text")
            text = "" if pd.isna(raw_text) else str(raw_text).strip()

            if not text or text.lower() in ("nan", "none", "null"):
                rejected_rows.append({"row_number": int(idx) + 2, "review_text": text, "reason": "Missing review text"})
                continue

            norm_text = text.lower()
            if norm_text in seen_in_file or norm_text in existing_texts:
                rejected_rows.append({"row_number": int(idx) + 2, "review_text": text[:120], "reason": "Duplicate review"})
                continue
            seen_in_file.add(norm_text)

            rating = None
            if "rating" in df.columns and pd.notna(row.get("rating")):
                try:
                    val = float(row["rating"])
                    if 1.0 <= val <= 5.0:
                        rating = val
                except (ValueError, TypeError):
                    rating = None

            ext_id = str(row["external_review_id"]).strip() if "external_review_id" in df.columns and pd.notna(row.get("external_review_id")) else None
            rev_date = str(row["review_date"]).strip() if "review_date" in df.columns and pd.notna(row.get("review_date")) else None
            src_url = str(row["source_url"]).strip() if "source_url" in df.columns and pd.notna(row.get("source_url")) else None
            src_plat = str(row["source_platform"]).strip() if "source_platform" in df.columns and pd.notna(row.get("source_platform")) else "Uploaded Dataset"
            is_syn = 1 if ("is_synthetic" in df.columns and str(row.get("is_synthetic")).strip().lower() in ("1", "true", "yes", "synthetic")) else 0

            valid_rows.append({
                "external_review_id": ext_id,
                "business_id": business_id,
                "business_name": biz_name,
                "review_text": text,
                "rating": rating,
                "review_date": rev_date,
                "source_url": src_url,
                "source_platform": src_plat,
                "is_synthetic": is_syn,
                "uploaded_by": uploaded_by,
            })

        cursor = conn.cursor()
        for vr in valid_rows:
            cursor.execute(
                """
                INSERT INTO reviews (
                    external_review_id, business_id, business_name, review_text, rating,
                    review_date, source_url, source_platform, is_synthetic, uploaded_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    vr["external_review_id"],
                    vr["business_id"],
                    vr["business_name"],
                    vr["review_text"],
                    vr["rating"],
                    vr["review_date"],
                    vr["source_url"],
                    vr["source_platform"],
                    vr["is_synthetic"],
                    vr["uploaded_by"],
                ),
            )

    return {
        "total_rows": total_rows,
        "valid_reviews_inserted": len(valid_rows),
        "rejected_count": len(rejected_rows),
        "rejected_rows": rejected_rows[:200],
        "preview": valid_rows[:10],
    }
