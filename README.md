# Guestbook – Guest Feedback Management

> *"Understand every guest's experience."*

**Guestbook** is a full-stack AI-powered guest feedback management and response platform for hospitality businesses (hotels & restaurants). It provides role-based authentication, multi-business isolation, CSV/Excel review ingestion, AI sentiment & theme analysis, executive summaries, and a mandatory **Human-in-the-Loop Approval Centre**.

## Technology Stack
- **Frontend:** React.js, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend:** Python, FastAPI, Pandas, Pydantic, PyJWT, bcrypt
- **AI Layer:** Google Gemini API (`google-genai`) with a clearly labelled **Fallback Mode** when `GEMINI_API_KEY` is not configured
- **Database:** SQLite (`reviewsense.db`)

## Quick Start

### 1. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
# Optional: add GEMINI_API_KEY, JWT_SECRET_KEY, INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_PASSWORD
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. On first launch, complete the **Initial Admin Setup** screen.
