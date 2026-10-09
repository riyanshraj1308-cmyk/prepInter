"""End-to-end API flow tests: real routing, Mongo persistence, scoring,
completion, stats and validation — with the Gemini layer mocked (see conftest).

Run from the repo root:  backend/.venv/bin/python -m pytest backend/tests
Requires a local MongoDB; the suite uses its own `preppilot_test` database.
"""
import pytest

from conftest import QUESTIONS


# --- auth -------------------------------------------------------------------

def test_register_returns_token(scenario):
    r = scenario["register"]
    assert r.status_code == 201, r.text
    assert r.json().get("access_token"), r.text


def test_login_with_registered_credentials(scenario):
    r = scenario["client"].post("/api/auth/login",
                                json={"email": "flow@example.com",
                                      "password": "secret123"})
    assert r.status_code == 200, r.text
    assert r.json().get("access_token"), r.text


def test_login_wrong_password_401(scenario):
    r = scenario["client"].post("/api/auth/login",
                                json={"email": "flow@example.com",
                                      "password": "wrong"})
    assert r.status_code == 401, r.status_code


def test_guest_session(scenario):
    r = scenario["guest"]
    assert r.status_code == 200 and r.json().get("guest_session_id"), r.text


# --- interview lifecycle ----------------------------------------------------

def test_start_interview(scenario):
    r = scenario["start"]
    assert r.status_code == 201, r.text
    body = r.json()
    assert body.get("total_questions") == 3, str(body)[:300]
    assert body.get("job_title"), str(body.get("job_title"))


def test_hint(scenario):
    r = scenario["hint"]
    assert r.status_code == 200 and r.json().get("hint"), r.text


def test_sse_stream(scenario):
    r = scenario["sse"]
    assert r.status_code == 200, r.text[:300]
    assert "text/event-stream" in r.headers.get("content-type", ""), \
        r.headers.get("content-type")
    assert "data:" in r.text and "[DONE]" in r.text, r.text[:300]


@pytest.mark.parametrize("idx", [1, 2, 3])
def test_answer_submission(scenario, idx):
    r = scenario["answers"][idx - 1]
    assert r.status_code == 200, r.text
    data = r.json()
    assert data.get("score") == 75, str(data)
    assert data.get("is_complete") is (idx == 3), str(data)


def test_interview_completed_with_summary(scenario):
    r = scenario["interview"]
    assert r.status_code == 200, r.text[:300]
    iv = r.json()
    assert iv.get("status") == "completed", str(iv.get("status"))
    assert isinstance(iv.get("summary"), dict), str(list(iv.keys()))
    assert iv.get("overall_score") == 75, str(iv.get("overall_score"))


# --- stats + history --------------------------------------------------------

def test_stats(scenario):
    r = scenario["stats"]
    assert r.status_code == 200, r.text
    s = r.json()
    assert s.get("total_interviews") == 1, str(s)
    assert s.get("avg_score") == 75.0, str(s)
    assert s.get("categories_breakdown") == {"technical": 80, "behavioral": 60}, str(s)


def test_history(scenario):
    r = scenario["history"]
    assert r.status_code == 200, r.text
    items = r.json().get("interviews", [])
    assert len(items) == 1, str(r.json())
    assert "id" in items[0] and "_id" not in items[0], str(items[:1])
    assert "questions" not in items[0], str(list(items[0].keys()))


def test_signed_out_401(scenario):
    r = scenario["client"].get("/api/sessions/me/stats")
    assert r.status_code == 401, r.status_code


# --- guest flow + validation ------------------------------------------------

def test_guest_start(scenario):
    assert scenario["guest_start"].status_code == 201, \
        scenario["guest_start"].text


def test_short_jd_rejected(scenario):
    assert scenario["short_jd"].status_code == 422, \
        scenario["short_jd"].status_code


def test_bad_question_id_404(scenario):
    assert scenario["bad_question"].status_code == 404, \
        scenario["bad_question"].status_code


def test_bad_interview_id_400(scenario):
    assert scenario["bad_interview_id"].status_code == 400, \
        scenario["bad_interview_id"].status_code
