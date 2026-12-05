from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import init_db
from app.services.auth_service import seed_initial_admin_if_configured
from app.routers import auth, businesses, users, reviews, analysis, responses, evaluation, settings

app = FastAPI(
    title="Guestbook API",
    description="Guestbook – Guest Feedback Management & AI Response System",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()
    seed_initial_admin_if_configured()


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "Guestbook Backend"}


app.include_router(auth.router)
app.include_router(businesses.router)
app.include_router(users.router)
app.include_router(reviews.router)
app.include_router(analysis.router)
app.include_router(responses.router)
app.include_router(evaluation.router)
app.include_router(settings.router)
