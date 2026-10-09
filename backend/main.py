import os
from dotenv import load_dotenv

# Load backend/.env BEFORE importing modules that read env vars at import time
# (core.security reads JWT_SECRET, services.gemini_service reads GEMINI_API_KEY).
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from core.database import connect_db, close_db
from routers import auth, sessions, interviews

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    yield
    await close_db()

app = FastAPI(title="PrepPilot API", version="1.0.0", lifespan=lifespan)

# Accept the configured frontend plus both loopback spellings (localhost and
# 127.0.0.1, any port) — browsers treat them as different origins.
_frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        _frontend_url,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(interviews.router, prefix="/api/interviews", tags=["interviews"])

@app.get("/health")
async def health():
    return {"status": "ok"}
