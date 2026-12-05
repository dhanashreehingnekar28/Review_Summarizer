import json
import math
import re
from collections import Counter
from typing import Dict, Any, List, Optional
from google.genai import types
from app.database import get_db
from app.services.ai_service import ai_service, THEME_SYSTEM_PROMPT


THEME_PROTOTYPES = {
    "Cleanliness": "clean spotless dirty stained bathroom bed sheets towel housekeeping dust odor smell mold",
    "Food Quality": "food breakfast dinner lunch meal dish taste delicious cold burnt fresh menu restaurant",
    "Staff Behaviour": "staff waiter receptionist manager friendly polite rude helpful courteous attitude welcoming",
    "Customer Service": "service check-in check-out slow fast prompt attentive response complaint booking",
    "Room Service": "room service delivery tray order housekeeping amenities pillows blanket",
    "Location": "location central metro airport beach walk view neighborhood quiet noisy",
    "Pricing": "price cost expensive cheap value money overpriced bill charges worth",
    "Facilities": "wifi internet pool gym parking elevator air conditioning ac heating shower",
    "Overall Experience": "stay visit experience recommend memorable disappointed overall trip",
}


def _tokenize(text: str) -> List[str]:
    return re.findall(r"[a-z]{2,}", text.lower())


def compute_tfidf_cosine(query_text: str, prototypes: Dict[str, str]) -> Dict[str, float]:
    docs = list(prototypes.values()) + [query_text]
    tokenized = [_tokenize(d) for d in docs]
    n_docs = len(docs)
    df: Counter = Counter()
    for tokens in tokenized:
        df.update(set(tokens))

    def vec(tokens: List[str]) -> Dict[str, float]:
        tf = Counter(tokens)
        total = len(tokens) or 1
        return {
            t: (c / total) * (math.log((n_docs + 1) / (df[t] + 1)) + 1.0)
            for t, c in tf.items()
        }

    q_vec = vec(tokenized[-1])
    q_norm = math.sqrt(sum(v * v for v in q_vec.values())) or 1.0

    scores = {}
    for idx, name in enumerate(prototypes.keys()):
        p_vec = vec(tokenized[idx])
        p_norm = math.sqrt(sum(v * v for v in p_vec.values())) or 1.0
        dot = sum(q_vec.get(k, 0.0) * v for k, v in p_vec.items())
        scores[name] = dot / (q_norm * p_norm)
    return scores


def run_theme_grouping(business_id: Optional[int] = None) -> Dict[str, Any]:
    with get_db() as conn:
        cursor = conn.cursor()
        params = []
        where_sql = ""
        if business_id is not None:
            where_sql = "WHERE r.business_id = ?"
            params.append(business_id)

        reviews = cursor.execute(
            f"""
            SELECT r.id, r.business_id, r.review_text, COALESCE(s.sentiment, 'Neutral') AS sentiment,
                   COALESCE(s.main_point, '') AS main_point
            FROM reviews r
            LEFT JOIN sentiment_results s ON r.id = s.review_id
            {where_sql}
            """,
            params,
        ).fetchall()

        if not reviews:
            return {"themes_count": 0, "assignments_count": 0, "is_demo": not ai_service.is_live}

        review_list = [dict(r) for r in reviews]
        is_demo = True

        client = ai_service._get_client()
        theme_defs: List[Dict[str, Any]] = []
        assignments: List[Dict[str, Any]] = []

        if client is not None:
            try:
                batch_payload = [
                    {"review_id": r["id"], "text": ai_service._sanitize_review_text(r["review_text"])[:350]}
                    for r in review_list[:120]
                ]
                resp = client.models.generate_content(
                    model=ai_service.settings.gemini_model,
                    contents=json.dumps(batch_payload),
                    config=types.GenerateContentConfig(
                        system_instruction=THEME_SYSTEM_PROMPT,
                        response_mime_type="application/json",
                        temperature=0.2,
                    ),
                )
                data = json.loads(resp.text)
                theme_defs = data.get("themes", [])
                assignments = data.get("assignments", [])
                is_demo = False
            except Exception:
                theme_defs = []
                assignments = []

        if not theme_defs or not assignments:
            is_demo = True
            assignments = []
            theme_review_map: Dict[str, List[Dict[str, Any]]] = {name: [] for name in THEME_PROTOTYPES}

            for r in review_list:
                if r["sentiment"] == "Insufficient Content":
                    continue
                sims = compute_tfidf_cosine(r["review_text"], THEME_PROTOTYPES)
                ranked = sorted(sims.items(), key=lambda x: x[1], reverse=True)
                matched = [name for name, score in ranked[:2] if score >= 0.04]
                if not matched:
                    matched = ["Overall Experience"]
                assignments.append({"review_id": r["id"], "themes": matched})
                for t_name in matched:
                    theme_review_map[t_name].append(r)

            theme_defs = []
            for t_name, t_revs in theme_review_map.items():
                if not t_revs:
                    continue
                pos_c = sum(1 for x in t_revs if x["sentiment"] == "Positive")
                neg_c = sum(1 for x in t_revs if x["sentiment"] == "Negative")
                requires_att = neg_c > pos_c or (neg_c >= 3 and neg_c / len(t_revs) >= 0.4)
                priority = "High" if neg_c > pos_c else ("Medium" if requires_att else "Normal")
                neg_points = [x["main_point"] for x in t_revs if x["sentiment"] == "Negative" and x["main_point"]][:3]
                theme_defs.append({
                    "name": t_name,
                    "description": f"Reviews discussing {t_name.lower()}",
                    "summary": (
                        f"[Fallback Mode] {len(t_revs)} reviews mention {t_name}: "
                        f"{pos_c} positive, {neg_c} negative."
                    ),
                    "common_complaints": neg_points,
                    "suggested_improvements": [f"Audit and address recurring {t_name.lower()} issues."] if neg_c > 0 else [],
                    "priority": priority,
                    "requires_attention": requires_att,
                })

        if business_id is not None:
            cursor.execute(
                "DELETE FROM review_themes WHERE review_id IN (SELECT id FROM reviews WHERE business_id = ?)",
                (business_id,),
            )
            cursor.execute("DELETE FROM themes WHERE business_id = ?", (business_id,))
        else:
            cursor.execute("DELETE FROM review_themes")
            cursor.execute("DELETE FROM themes")

        theme_id_map = {}
        for t in theme_defs:
            cursor.execute(
                """
                INSERT INTO themes (
                    business_id, name, description, summary, common_complaints,
                    suggested_improvements, priority, requires_attention, is_demo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    business_id,
                    t["name"],
                    t.get("description", ""),
                    t.get("summary", ""),
                    json.dumps(t.get("common_complaints", [])),
                    json.dumps(t.get("suggested_improvements", [])),
                    t.get("priority", "Normal"),
                    1 if t.get("requires_attention") else 0,
                    1 if is_demo else 0,
                ),
            )
            theme_id_map[t["name"]] = cursor.lastrowid

        rev_sentiment_map = {r["id"]: r["sentiment"] for r in review_list}
        assign_count = 0
        for a in assignments:
            rid = a.get("review_id")
            for t_name in a.get("themes", []):
                tid = theme_id_map.get(t_name)
                if tid and rid in rev_sentiment_map:
                    cursor.execute(
                        """
                        INSERT OR IGNORE INTO review_themes (review_id, theme_id, sentiment_context)
                        VALUES (?, ?, ?)
                        """,
                        (rid, tid, rev_sentiment_map[rid]),
                    )
                    assign_count += 1

    return {
        "themes_count": len(theme_id_map),
        "assignments_count": assign_count,
        "is_demo": is_demo,
    }


def get_theme_breakdown(business_id: Optional[int] = None, allowed_business_ids: Optional[List[int]] = None) -> List[Dict[str, Any]]:
    with get_db() as conn:
        cursor = conn.cursor()
        if business_id is not None:
            themes = cursor.execute("SELECT * FROM themes WHERE business_id = ? OR business_id IS NULL ORDER BY id ASC", (business_id,)).fetchall()
        else:
            themes = cursor.execute("SELECT * FROM themes ORDER BY id ASC").fetchall()

        results = []
        for t in themes:
            query = """
                SELECT r.id, r.review_text, r.rating, r.business_name,
                       COALESCE(s.sentiment, 'Neutral') AS sentiment
                FROM review_themes rt
                JOIN reviews r ON rt.review_id = r.id
                LEFT JOIN sentiment_results s ON r.id = s.review_id
                WHERE rt.theme_id = ?
            """
            params: List[Any] = [t["id"]]
            if business_id is not None:
                query += " AND r.business_id = ?"
                params.append(business_id)
            elif allowed_business_ids is not None:
                if not allowed_business_ids:
                    continue
                placeholders = ",".join("?" for _ in allowed_business_ids)
                query += f" AND r.business_id IN ({placeholders})"
                params.extend(allowed_business_ids)

            rows = cursor.execute(query, params).fetchall()
            if not rows:
                continue
            unique_ids = {r["id"] for r in rows}
            pos = sum(1 for r in rows if r["sentiment"] == "Positive")
            neg = sum(1 for r in rows if r["sentiment"] == "Negative")
            neu = sum(1 for r in rows if r["sentiment"] == "Neutral")
            reps = [dict(r) for r in rows[:3]]
            results.append({
                "id": t["id"],
                "name": t["name"],
                "description": t["description"],
                "summary": t["summary"],
                "common_complaints": json.loads(t["common_complaints"]) if t["common_complaints"] else [],
                "suggested_improvements": json.loads(t["suggested_improvements"]) if t["suggested_improvements"] else [],
                "priority": t["priority"] or ("High" if t["requires_attention"] else "Normal"),
                "requires_attention": bool(t["requires_attention"]),
                "is_demo": bool(t["is_demo"]),
                "unique_reviews_count": len(unique_ids),
                "total_mentions": len(rows),
                "positive_count": pos,
                "negative_count": neg,
                "neutral_count": neu,
                "representative_reviews": reps,
            })
        results.sort(key=lambda x: x["unique_reviews_count"], reverse=True)
        return results
