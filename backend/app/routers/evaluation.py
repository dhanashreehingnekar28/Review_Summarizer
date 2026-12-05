import json
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import PlainTextResponse
from app.database import get_db
from app.services.auth_service import get_current_user, require_admin
from app.services.evaluation_service import run_evaluation

router = APIRouter(prefix="/api/evaluation", tags=["Evaluation"])


@router.post("/run")
def trigger_evaluation(current_user: dict = Depends(require_admin)):
    try:
        return run_evaluation()
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/latest")
def get_latest_evaluation(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        run = conn.execute("SELECT * FROM evaluation_runs ORDER BY id DESC LIMIT 1").fetchone()
        if not run:
            return {"run": None, "cases": []}
        cases = conn.execute(
            "SELECT * FROM evaluation_cases WHERE run_id = ? ORDER BY case_index ASC",
            (run["id"],),
        ).fetchall()
        parsed_cases = []
        for c in cases:
            item = dict(c)
            item["expected_themes"] = json.loads(item["expected_themes"]) if item.get("expected_themes") else []
            item["actual_themes"] = json.loads(item["actual_themes"]) if item.get("actual_themes") else []
            item["is_correct"] = bool(item["is_correct"])
            parsed_cases.append(item)
        run_dict = dict(run)
        run_dict["is_demo"] = bool(run_dict["is_demo"])
        return {"run": run_dict, "cases": parsed_cases}


@router.get("/report")
def download_evaluation_report(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        run = conn.execute("SELECT * FROM evaluation_runs ORDER BY id DESC LIMIT 1").fetchone()
        if not run:
            raise HTTPException(status_code=404, detail="No evaluation run found. Run evaluation first.")
        cases = conn.execute(
            "SELECT * FROM evaluation_cases WHERE run_id = ? ORDER BY case_index ASC",
            (run["id"],),
        ).fetchall()

    mode_label = "Fallback Mode" if run["is_demo"] else "Live Gemini AI Mode"
    lines = [
        "# Guestbook AI Agent Evaluation Report",
        f"- **Run ID:** {run['id']}",
        f"- **Mode:** {mode_label}",
        f"- **Timestamp:** {run['created_at']}",
        f"- **Total Test Cases:** {run['total_cases']}",
        f"- **Correct Classifications:** {run['correct_count']}/{run['total_cases']}",
        "",
        "## Sentiment Classification Metrics",
        f"- **Accuracy:** {run['accuracy'] * 100:.2f}%",
        f"- **Macro Precision:** {run['precision_macro'] * 100:.2f}%",
        f"- **Macro Recall:** {run['recall_macro'] * 100:.2f}%",
        f"- **Macro F1-Score:** {run['f1_macro'] * 100:.2f}%",
        "",
        "## Theme-Grouping Evaluation (Separate)",
        f"- **Theme Overlap (Jaccard):** {run['theme_overlap_score'] * 100:.2f}%",
        "",
        "## Failure Cases",
    ]
    failures = [c for c in cases if not c["is_correct"]]
    if not failures:
        lines.append("No sentiment misclassifications in this run.")
    else:
        for f_case in failures:
            lines.append(f"### Case #{f_case['case_index']}")
            lines.append(f"- **Review:** {f_case['review_text']}")
            lines.append(f"- **Expected:** {f_case['expected_sentiment']} | **Actual:** {f_case['actual_sentiment']}")
            lines.append(f"- **Reason:** {f_case['failure_reason']}")
            lines.append("")

    return PlainTextResponse(
        "\n".join(lines),
        media_type="text/markdown",
        headers={"Content-Disposition": "attachment; filename=guestbook_evaluation_report.md"},
    )
