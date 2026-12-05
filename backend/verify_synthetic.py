import csv
import io
import requests

BASE = "http://127.0.0.1:8000/api"
login = requests.post(
    f"{BASE}/auth/login",
    json={"email": "admin@guestbook.local", "password": "password123"},
).json()
hdr = {"Authorization": f"Bearer {login['access_token']}"}

before_real = requests.get(f"{BASE}/analysis/dashboard?data_type=real", headers=hdr).json()["total_reviews"]
before_syn = requests.get(f"{BASE}/analysis/dashboard?data_type=synthetic", headers=hdr).json()["total_reviews"]

dl = requests.get(f"{BASE}/reviews/sample-csv")
assert dl.status_code == 200
rows = list(csv.DictReader(io.StringIO(dl.content.decode("utf-8-sig"))))
print("1. Downloaded rows:", len(rows))
print("2. Columns:", list(rows[0].keys()))
assert len(rows) == 100
assert all(r["Data Type"] == "SYNTHETIC" for r in rows)
assert all(r["Source Platform"] == "Synthetic Sample" for r in rows)
assert all(r["Source URL"] == "" for r in rows)

after_real = requests.get(f"{BASE}/analysis/dashboard?data_type=real", headers=hdr).json()["total_reviews"]
after_syn = requests.get(f"{BASE}/analysis/dashboard?data_type=synthetic", headers=hdr).json()["total_reviews"]
assert before_real == after_real and before_syn == after_syn
print("3. Download did NOT insert into DB. Real:", after_real, "| Synthetic:", after_syn)
