"""Shared test setup.

Forces the app onto an isolated ``preppilot_test`` database (so running the
suite never touches dev data) and stubs the Gemini layer, so the suite runs
fully offline with no GEMINI_API_KEY.
"""
import os
import sys

import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

# Must be set BEFORE `main` is imported: core.database reads MONGODB_DB at
# connect time and load_dotenv never overrides vars already in the environment.
os.environ["MONGODB_DB"] = "preppilot_test"
os.environ.setdefault("GEMINI_API_KEY", "test-key")

JD = (
    "Senior Backend Engineer at Acme. We need 5+ years of Python, FastAPI, "
    "MongoDB, Docker, CI/CD, REST design, testing and mentoring experience "
    "for our platform team."
)

QUESTIONS = [
    {"id": "q1", "text": "Explain FastAPI dependency injection.", "category": "technical",
     "difficulty": "medium", "order": 1, "key_points": ["Depends", "providers"]},
    {"id": "q2", "text": "How does Motor keep asyncio non-blocking?", "category": "technical",
     "difficulty": "medium", "order": 2, "key_points": ["async driver"]},
    {"id": "q3", "text": "Describe a time you handled production incident.",
     "category": "behavioral", "difficulty": "medium", "order": 3,
     "key_points": ["ownership"]},
]


async def fake_generate_questions(jd, difficulty, n):
    return QUESTIONS[:n]


async def fake_evaluate_answer(question, answer, key_points, job_context):
    return {"score": 75, "strengths": ["clear structure"],
            "improvements": ["add examples"], "ideal_answer_summary": "model answer",
            "next_difficulty": "medium"}


async def fake_generate_overall_summary(questions, answers, scores, job_title):
    return {"overall_score": sum(scores) // len(scores), "grade": "B",
            "headline": "Solid performance", "top_strengths": ["depth"],
            "top_improvements": ["pace"],
            "category_scores": {"technical": 80, "behavioral": 60},
            "readiness": "almost_ready"}


async def fake_generate_hint(question, answer_so_far, key_points):
    return "Think about the request lifecycle."


async def fake_stream_feedback(question, answer):
    yield "Nice start. "
    yield "Add concrete detail."


@pytest.fixture(scope="session")
def scenario():
    """Run the full user journey once; individual tests assert on the captured
    responses stored in the returned dict."""
    from unittest.mock import patch

    from fastapi.testclient import TestClient
    from pymongo import MongoClient

    import main
    from services import gemini_service

    sync = MongoClient(os.getenv("MONGODB_URI", "mongodb://localhost:27017"))
    sync.drop_database("preppilot_test")
    sync.close()

    patches = patch.multiple(
        gemini_service,
        generate_questions=fake_generate_questions,
        evaluate_answer=fake_evaluate_answer,
        generate_overall_summary=fake_generate_overall_summary,
        generate_hint=fake_generate_hint,
        stream_feedback=fake_stream_feedback,
    )

    results = {}
    with patches:
        with TestClient(main.app) as client:
            results["client"] = client

            results["register"] = client.post(
                "/api/auth/register",
                json={"name": "Flow User", "email": "flow@example.com",
                      "password": "secret123"})
            token = results["register"].json().get("access_token", "")
            results["headers"] = {"Authorization": f"Bearer {token}"}

            results["guest"] = client.post("/api/sessions/guest")

            results["start"] = client.post("/api/interviews/start", json={
                "job_description": JD, "difficulty": "medium",
                "num_questions": 3,
                "guest_session_id": results["guest"].json().get("guest_session_id")},
                headers=results["headers"])
            results["iid"] = results["start"].json().get("id")

            results["hint"] = client.post(
                f"/api/interviews/{results['iid']}/hint",
                json={"question_id": "q1", "answer_so_far": ""},
                headers=results["headers"])

            results["sse"] = client.get(
                f"/api/interviews/{results['iid']}/stream-feedback",
                params={"question_id": "q1", "answer": "my answer"},
                headers=results["headers"])

            results["answers"] = []
            for i, q in enumerate(QUESTIONS, start=1):
                results["answers"].append(client.post(
                    f"/api/interviews/{results['iid']}/answers",
                    json={"question_id": q["id"], "answer": f"answer {i}",
                          "time_taken_seconds": 30},
                    headers=results["headers"]))

            results["interview"] = client.get(
                f"/api/interviews/{results['iid']}", headers=results["headers"])
            results["stats"] = client.get(
                "/api/sessions/me/stats", headers=results["headers"])
            results["history"] = client.get(
                "/api/sessions/me/interviews", headers=results["headers"])

            results["guest_start"] = client.post("/api/interviews/start", json={
                "job_description": JD, "difficulty": "easy", "num_questions": 3})

            results["short_jd"] = client.post("/api/interviews/start", json={
                "job_description": "too short", "difficulty": "medium",
                "num_questions": 3})

            results["bad_question"] = client.post(
                f"/api/interviews/{results['iid']}/hint",
                json={"question_id": "nope", "answer_so_far": ""},
                headers=results["headers"])

            results["bad_interview_id"] = client.get(
                "/api/interviews/not-an-id", headers=results["headers"])

            yield results
