import json
import os
from typing import Dict, Any, List
from app.database import get_db
from app.services.ai_service import ai_service
from app.services.theme_service import THEME_PROTOTYPES, compute_tfidf_cosine


EVAL_DATASET_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "evaluation_dataset.json")


def _predict_themes_for_text(text: str) -> List[str]:
    sims = compute_tfidf_cosine(text, THEME_PROTOTYPES)
    ranked = sorted(sims.items(), key=lambda x: x[1], reverse=True)
    matched = [name for name, score in ranked[:2] if score >= 0.04]
    return matched or ["Overall Experience"]


def _compute_classification_metrics(y_true: List[str], y_pred: List[str]):
    labels = ["Positive", "Negative", "Neutral"]
    correct = sum(1 for t, p in zip(y_true, y_pred) if t == p)
    accuracy = correct / len(y_true) if y_true else 0.0

    precisions, recalls, f1s = [], [], []
    for lbl in labels:
        tp = sum(1 for t, p in zip(y_true, y_pred) if t == lbl and p == lbl)
        fp = sum(1 for t, p in zip(y_true, y_pred) if t != lbl and p == lbl)
        fn = sum(1 for t, p in zip(y_true, y_pred) if t == lbl and p != lbl)
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec) / (prec + rec) if (prec + rec) > 0 else 0.0
        precisions.append(prec)
        recalls.append(rec)
        f1s.append(f1)

    return (
        accuracy,
        sum(precisions) / len(labels),
        sum(recalls) / len(labels),
        sum(f1s) / len(labels),
    )


def run_evaluation() -> Dict[str, Any]:
    if not os.path.exists(EVAL_DATASET_PATH):
        raise FileNotFoundError(f"Evaluation dataset not found at {EVAL_DATASET_PATH}")

    with open(EVAL_DATASET_PATH, "r", encoding="utf-8") as f:
        dataset = json.load(f)

    y_true = []
    y_pred = []
    case_results = []
    theme_overlaps = []
    is_demo = not ai_service.is_live

    for idx, item in enumerate(dataset, start=1):
        text = item["review_text"]
        expected_sent = item["expected_sentiment"]
        expected_themes = item.get("expected_themes", [])

        pred = ai_service.analyze_sentiment(text, item.get("rating"))
        actual_sent = pred["sentiment"]
        if pred.get("is_demo"):
            is_demo = True

        actual_themes = _predict_themes_for_text(text)
        is_correct = actual_sent == expected_sent

        y_true.append(expected_sent)
        y_pred.append(actual_sent)

        if expected_themes:
            exp_set = set(expected_themes)
            act_set = set(actual_themes)
            jaccard = len(exp_set & act_set) / len(exp_set | act_set) if (exp_set | act_set) else 1.0
            theme_overlaps.append(jaccard)

        failure_reason = None
        if not is_correct:
            failure_reason = (
                f"Expected {expected_sent} but predicted {actual_sent}. "
                f"Likely due to mixed/nuanced phrasing or sarcasm in: '{text[:80]}...'"
            )

        case_results.append({
            "case_index": idx,
            "review_text": text,
            "expected_sentiment": expected_sent,
            "actual_sentiment": actual_sent,
            "is_correct": is_correct,
            "expected_themes": expected_themes,
            "actual_themes": actual_themes,
            "failure_reason": failure_reason,
        })

    acc, prec, rec, f1 = _compute_classification_metrics(y_true, y_pred)
    theme_score = sum(theme_overlaps) / len(theme_overlaps) if theme_overlaps else 0.0
    correct_count = sum(1 for c in case_results if c["is_correct"])

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO evaluation_runs (
                total_cases, correct_count, accuracy, precision_macro,
                recall_macro, f1_macro, theme_overlap_score, is_demo, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                len(case_results),
                correct_count,
                round(acc, 4),
                round(prec, 4),
                round(rec, 4),
                round(f1, 4),
                round(theme_score, 4),
                1 if is_demo else 0,
                "Evaluated on 25 manually labelled hospitality reviews.",
            ),
        )
        run_id = cursor.lastrowid

        for c in case_results:
            cursor.execute(
                """
                INSERT INTO evaluation_cases (
                    run_id, case_index, review_text, expected_sentiment,
                    actual_sentiment, is_correct, expected_themes, actual_themes, failure_reason
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    run_id,
                    c["case_index"],
                    c["review_text"],
                    c["expected_sentiment"],
                    c["actual_sentiment"],
                    1 if c["is_correct"] else 0,
                    json.dumps(c["expected_themes"]),
                    json.dumps(c["actual_themes"]),
                    c["failure_reason"],
                ),
            )

    return {
        "run_id": run_id,
        "total_cases": len(case_results),
        "correct_count": correct_count,
        "accuracy": round(acc, 4),
        "precision_macro": round(prec, 4),
        "recall_macro": round(rec, 4),
        "f1_macro": round(f1, 4),
        "theme_overlap_score": round(theme_score, 4),
        "is_demo": is_demo,
        "cases": case_results,
    }
