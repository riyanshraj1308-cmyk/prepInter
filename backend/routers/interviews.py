from fastapi import APIRouter, Depends, HTTPException, Header
from fastapi.responses import StreamingResponse
from core.database import get_db
from core.security import get_optional_user
from models.schemas import StartInterviewRequest, SubmitAnswerRequest, HintRequest
from services import gemini_service
from services.gemini_service import GeminiError
from services.jd_parser import extract_job_title, fetch_jd_from_url
from bson import ObjectId
from datetime import datetime
import json
import asyncio

router = APIRouter()


def _ai_error(e: GeminiError) -> HTTPException:
    """Turn an AI-service failure into a clean JSON error for the client."""
    return HTTPException(status_code=e.status_code, detail=str(e))

def _serialize(doc: dict) -> dict:
    if "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    return doc

@router.post("/start", status_code=201)
async def start_interview(
    body: StartInterviewRequest,
    user=Depends(get_optional_user)
):
    db = get_db()
    jd_text = body.job_description

    # If it looks like a URL, fetch it
    if jd_text.strip().startswith("http"):
        try:
            jd_text = await fetch_jd_from_url(jd_text.strip())
        except Exception:
            raise HTTPException(400, "Could not fetch job description from URL")

    job_title = extract_job_title(jd_text)

    # Generate questions via Gemini
    try:
        questions = await gemini_service.generate_questions(
            jd_text, body.difficulty.value, body.num_questions
        )
    except GeminiError as e:
        raise _ai_error(e)

    interview = {
        "user_id": user["sub"] if user else None,
        "guest_session_id": body.guest_session_id,
        "job_title": job_title,
        "job_description": jd_text[:2000],
        "difficulty": body.difficulty.value,
        "questions": questions,
        "answers": [],
        "scores": [],
        "status": "in_progress",
        "current_question": 0,
        "created_at": datetime.utcnow(),
    }
    result = await db.interviews.insert_one(interview)
    interview_id = str(result.inserted_id)

    return {
        "id": interview_id,
        "job_title": job_title,
        "difficulty": body.difficulty.value,
        "questions": questions,
        "total_questions": len(questions),
    }

@router.post("/{interview_id}/answers")
async def submit_answer(
    interview_id: str,
    body: SubmitAnswerRequest,
    user=Depends(get_optional_user)
):
    db = get_db()
    try:
        interview = await db.interviews.find_one({"_id": ObjectId(interview_id)})
    except Exception:
        raise HTTPException(400, "Invalid interview ID")

    if not interview:
        raise HTTPException(404, "Interview not found")

    # Find the question
    question_obj = next((q for q in interview["questions"] if q["id"] == body.question_id), None)
    if not question_obj:
        raise HTTPException(404, "Question not found")

    # Evaluate the answer
    try:
        feedback = await gemini_service.evaluate_answer(
            question=question_obj["text"],
            answer=body.answer,
            key_points=question_obj.get("key_points", []),
            job_context=interview["job_description"]
        )
    except GeminiError as e:
        raise _ai_error(e)

    answer_record = {
        "question_id": body.question_id,
        "answer": body.answer,
        "time_taken_seconds": body.time_taken_seconds,
        "feedback": feedback,
        "score": feedback["score"],
        "submitted_at": datetime.utcnow().isoformat(),
    }

    await db.interviews.update_one(
        {"_id": ObjectId(interview_id)},
        {
            "$push": {"answers": answer_record},
            "$inc": {"current_question": 1}
        }
    )

    # Check if all questions answered
    total = len(interview["questions"])
    answered = len(interview["answers"]) + 1

    if answered >= total:
        # Generate summary
        all_answers = interview["answers"] + [answer_record]
        questions_text = [q["text"] for q in interview["questions"]]
        answers_text = [a["answer"] for a in all_answers]
        scores = [a["score"] for a in all_answers]

        try:
            summary = await gemini_service.generate_overall_summary(
                questions_text, answers_text, scores, interview["job_title"]
            )
        except GeminiError as e:
            raise _ai_error(e)
        await db.interviews.update_one(
            {"_id": ObjectId(interview_id)},
            {"$set": {
                "status": "completed",
                "overall_score": summary["overall_score"],
                "grade": summary["grade"],
                "summary": summary,
                "category_scores": summary.get("category_scores", {}),
                "completed_at": datetime.utcnow()
            }}
        )

    return {
        "feedback": feedback,
        "score": feedback["score"],
        "question_number": answered,
        "is_complete": answered >= total,
    }

@router.post("/{interview_id}/hint")
async def get_hint(interview_id: str, body: HintRequest, user=Depends(get_optional_user)):
    db = get_db()
    try:
        interview = await db.interviews.find_one({"_id": ObjectId(interview_id)})
    except Exception:
        raise HTTPException(400, "Invalid interview ID")
    if not interview:
        raise HTTPException(404, "Interview not found")

    question_obj = next((q for q in interview["questions"] if q["id"] == body.question_id), None)
    if not question_obj:
        raise HTTPException(404, "Question not found")

    try:
        hint = await gemini_service.generate_hint(
            question=question_obj["text"],
            answer_so_far=body.answer_so_far,
            key_points=question_obj.get("key_points", [])
        )
    except GeminiError as e:
        raise _ai_error(e)
    return {"hint": hint}

@router.get("/{interview_id}/stream-feedback")
async def stream_feedback(
    interview_id: str,
    question_id: str,
    answer: str,
    user=Depends(get_optional_user)
):
    """SSE endpoint for real-time streaming feedback."""
    db = get_db()
    try:
        interview = await db.interviews.find_one({"_id": ObjectId(interview_id)})
    except Exception:
        raise HTTPException(400, "Invalid ID")
    if not interview:
        raise HTTPException(404, "Not found")

    question_obj = next((q for q in interview["questions"] if q["id"] == question_id), None)
    if not question_obj:
        raise HTTPException(404, "Question not found")

    # Fail fast: an error raised inside the generator would kill the stream mid-flight.
    try:
        gemini_service.require_api_key()
    except GeminiError as e:
        raise _ai_error(e)

    async def event_generator():
        try:
            async for chunk in gemini_service.stream_feedback(question_obj["text"], answer):
                yield f"data: {json.dumps({'text': chunk})}\n\n"
        except GeminiError as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

@router.get("/{interview_id}")
async def get_interview(interview_id: str, user=Depends(get_optional_user)):
    db = get_db()
    try:
        interview = await db.interviews.find_one({"_id": ObjectId(interview_id)})
    except Exception:
        raise HTTPException(400, "Invalid ID")
    if not interview:
        raise HTTPException(404, "Not found")
    return _serialize(interview)
