import requests

BASE = "http://127.0.0.1:8000/api"

print("1. Health:", requests.get(f"{BASE}/health").json())
setup = requests.get(f"{BASE}/auth/setup-status").json()
print("2. Setup status:", setup)

if setup["needs_admin_setup"]:
    res = requests.post(
        f"{BASE}/auth/setup-admin",
        json={"name": "Admin User", "email": "admin@guestbook.local", "password": "password123"},
    ).json()
else:
    res = requests.post(
        f"{BASE}/auth/login",
        json={"email": "admin@guestbook.local", "password": "password123"},
    ).json()

admin_hdr = {"Authorization": f"Bearer {res['access_token']}"}
print("3. Admin auth OK:", res["user"]["role"])

# Create staff (or ignore if already exists)
staff_res = requests.post(
    f"{BASE}/users",
    headers=admin_hdr,
    json={"name": "Staff One", "email": "staff1@guestbook.local", "password": "password123", "business_ids": [1]},
)
print("4. Staff create status:", staff_res.status_code)

staff_login = requests.post(
    f"{BASE}/auth/login",
    json={"email": "staff1@guestbook.local", "password": "password123"},
).json()
staff_hdr = {"Authorization": f"Bearer {staff_login['access_token']}"}

# Verify staff cannot access admin-only upload or approve
r_forbid = requests.post(f"{BASE}/evaluation/run", headers=staff_hdr)
print("5. Staff forbidden on /evaluation/run:", r_forbid.status_code)

dash = requests.get(f"{BASE}/analysis/dashboard", headers=admin_hdr).json()
print("6. Dashboard:", {
    "total_reviews": dash["total_reviews"],
    "analyzed_reviews": dash["analyzed_reviews"],
    "pos": dash["positive_reviews"],
    "neg": dash["negative_reviews"],
    "neu": dash["neutral_reviews"],
    "ins": dash["insufficient_reviews"],
})
