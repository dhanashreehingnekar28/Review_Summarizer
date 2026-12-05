import requests

BASE = "http://127.0.0.1:8000/api"

print("1. Health:", requests.get(f"{BASE}/health").json())

with open("data/sample_reviews_100.csv", "rb") as f:
    up = requests.post(
        f"{BASE}/reviews/upload",
        files={"file": ("sample_reviews_100.csv", f, "text/csv")},
    ).json()
print("2. Upload:", {k: v for k, v in up.items() if k != "preview"})

ana = requests.post(f"{BASE}/analysis/run-all").json()
print("3. Analysis:", {"sentiment": ana["sentiment"], "themes": ana["themes"]})

gen = requests.post(f"{BASE}/responses/generate-batch?limit=10").json()
print("4. Batch responses:", gen)

resps = requests.get(f"{BASE}/responses").json()["responses"]
rid0, rid1 = resps[0]["id"], resps[1]["id"]
requests.put(
    f"{BASE}/responses/{rid0}/edit",
    json={"edited_response": "Edited polite response for testing."},
).raise_for_status()
app_res = requests.post(f"{BASE}/responses/{rid0}/approve", json={}).json()
rej_res = requests.post(f"{BASE}/responses/{rid1}/reject", json={}).json()
print("5. Approval status:", app_res["status"], "| Rejection status:", rej_res["status"])

ev = requests.post(f"{BASE}/evaluation/run").json()
print(
    "6. Evaluation:",
    {
        "total": ev["total_cases"],
        "correct": ev["correct_count"],
        "accuracy": ev["accuracy"],
        "f1": ev["f1_macro"],
        "theme_overlap": ev["theme_overlap_score"],
    },
)

dash = requests.get(f"{BASE}/analysis/dashboard").json()
print(
    "7. Dashboard:",
    {
        "total_reviews": dash["total_reviews"],
        "pos": dash["positive_reviews"],
        "neg": dash["negative_reviews"],
        "neu": dash["neutral_reviews"],
        "top_theme": dash["most_frequent_theme"],
        "pending": dash["pending_approvals"],
    },
)
