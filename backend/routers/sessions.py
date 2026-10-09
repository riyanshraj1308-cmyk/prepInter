from fastapi import APIRouter, Depends, HTTPException
from core.database import get_db
from core.security import get_current_user, get_optional_user
from models.schemas import InterviewStats
from bson import ObjectId
from datetime import datetime
import uuid

router = APIRouter()


def _as_score(value) -> int:
    """Coerce whatever the AI returned into an int score (never raises)."""
    try:
        return max(0, min(100, int(round(float(value)))))
    except (TypeError, ValueError):
        return 0

@router.post("/guest")
async def create_guest_session():
    """Create a guest session ID."""
    return {"guest_session_id": str(uuid.uuid4())}

@router.get("/me/stats", response_model=InterviewStats)
async def get_my_stats(user=Depends(get_current_user)):
    db = get_db()
    interviews = await db.interviews.find(
        {"user_id": user["sub"], "status": "completed"}
    ).to_list(length=100)

    if not interviews:
        return InterviewStats(
            total_interviews=0,
            avg_score=0.0,
            best_score=0,
            categories_breakdown={}
        )

    scores = [_as_score(i.get("overall_score", 0)) for i in interviews]
    all_categories = {}
    for interview in interviews:
        for cat, score in interview.get("category_scores", {}).items():
            all_categories.setdefault(cat, []).append(_as_score(score))

    category_avgs = {k: round(sum(v)/len(v)) for k, v in all_categories.items()}

    return InterviewStats(
        total_interviews=len(interviews),
        avg_score=round(sum(scores) / len(scores), 1),
        best_score=max(scores),
        categories_breakdown=category_avgs
    )

@router.get("/me/interviews")
async def get_my_interviews(user=Depends(get_current_user), skip: int = 0, limit: int = 10):
    db = get_db()
    cursor = db.interviews.find(
        {"user_id": user["sub"]},
        {"questions": 0}  # exclude heavy fields
    ).sort("created_at", -1).skip(skip).limit(limit)
    interviews = await cursor.to_list(length=limit)
    for i in interviews:
        i["id"] = str(i.pop("_id"))
    return {"interviews": interviews, "skip": skip, "limit": limit}
