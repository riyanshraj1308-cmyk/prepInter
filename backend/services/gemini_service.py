import os
import json
import asyncio
import httpx
from typing import AsyncGenerator

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
GEMINI_BASE_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}"

# Placeholder value from .env.example — treated as "not configured".
_PLACEHOLDERS = {"", "your_gemini_api_key_here", "your_google_ai_studio_key"}


class GeminiError(Exception):
    """Raised when the AI backend cannot be used. status_code is safe to return to clients."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def require_api_key():
    if (GEMINI_API_KEY or "").strip() in _PLACEHOLDERS:
        raise GeminiError(
            "AI is not configured: set GEMINI_API_KEY in backend/.env "
            "(copy .env.example) and restart the server.",
            status_code=503,
        )


def _parse_json(raw: str):
    """Parse a JSON payload, tolerating markdown fences some models add anyway."""
    text = raw.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[-1] if "\n" in text else text
        text = text.rsplit("```", 1)[0]
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = min((i for i in (text.find("{"), text.find("[")) if i != -1), default=-1)
        end = max(text.rfind("}"), text.rfind("]"))
        if start == -1 or end <= start:
            raise GeminiError("AI returned an unreadable response. Please try again.")
        try:
            return json.loads(text[start:end + 1])
        except json.JSONDecodeError as e:
            raise GeminiError("AI returned an unreadable response. Please try again.") from e


def _as_object(parsed) -> dict:
    if not isinstance(parsed, dict):
        raise GeminiError("AI returned an unreadable response. Please try again.")
    return parsed


# Transient upstream states worth retrying: rate limits, overload, gateway errors.
_RETRYABLE_STATUS = {429, 500, 502, 503, 504}
_MAX_ATTEMPTS = 3


async def _call_gemini(prompt: str, json_mode: bool = False) -> str:
    """Call Gemini and return the text response, retrying transient failures."""
    require_api_key()
    url = f"{GEMINI_BASE_URL}:generateContent?key={GEMINI_API_KEY}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 2048,
        }
    }
    if json_mode:
        payload["generationConfig"]["responseMimeType"] = "application/json"

    last_error: GeminiError | None = None
    for attempt in range(_MAX_ATTEMPTS):
        if attempt:
            # 1s, 2s — short backoff so the UI stays responsive.
            await asyncio.sleep(attempt)
        try:
            async with httpx.AsyncClient(timeout=60) as client:
                resp = await client.post(url, json=payload)
        except httpx.HTTPError as e:
            last_error = GeminiError(f"Could not reach the AI service: {e or type(e).__name__}")
            continue

        if resp.status_code < 400:
            data = resp.json()
            try:
                return data["candidates"][0]["content"]["parts"][0]["text"]
            except (KeyError, IndexError) as e:
                raise GeminiError("AI returned an empty response. Please try again.") from e

        detail = "unknown error"
        try:
            detail = resp.json()["error"]["message"]
        except Exception:
            detail = resp.text[:200]
        # A bad/revoked key is a configuration problem, not an upstream outage.
        status = 503 if resp.status_code in (400, 401, 403) and "api key" in detail.lower() else 502
        last_error = GeminiError(f"AI service error ({resp.status_code}): {detail}", status_code=status)
        if resp.status_code not in _RETRYABLE_STATUS:
            raise last_error

    assert last_error is not None
    raise last_error

async def generate_questions(job_description: str, difficulty: str, num_questions: int) -> list:
    """Generate interview questions from a job description."""
    prompt = f"""You are an expert technical interviewer. Analyze this job description and generate exactly {num_questions} interview questions.

JOB DESCRIPTION:
{job_description}

DIFFICULTY: {difficulty}

Return ONLY a JSON array (no markdown, no explanation) with this exact structure:
[
  {{
    "id": "q1",
    "text": "question text here",
    "category": "technical|behavioral|system_design|problem_solving",
    "difficulty": "{difficulty}",
    "order": 1,
    "key_points": ["point1", "point2"]
  }}
]

Rules:
- Mix categories based on the JD (more technical for engineering roles, etc.)
- For {difficulty} difficulty: {"straightforward and fundamental" if difficulty == "easy" else "moderately challenging with depth" if difficulty == "medium" else "complex, multi-part, requiring deep expertise"}
- Questions must be directly relevant to the specific role and technologies mentioned
- No generic questions like 'tell me about yourself'"""

    raw = await _call_gemini(prompt, json_mode=True)
    questions = _parse_json(raw)
    if not isinstance(questions, list) or not questions:
        raise GeminiError("AI did not return any questions. Please try again.")
    return questions

async def evaluate_answer(question: str, answer: str, key_points: list, job_context: str) -> dict:
    """Evaluate a candidate's answer and return structured feedback."""
    prompt = f"""You are a senior interviewer evaluating a candidate's answer. Be fair but rigorous.

JOB CONTEXT: {job_context[:300]}

QUESTION: {question}

KEY POINTS TO LOOK FOR: {', '.join(key_points)}

CANDIDATE'S ANSWER: {answer if answer.strip() else "[No answer provided]"}

Return ONLY a JSON object (no markdown):
{{
  "score": <integer 0-100>,
  "strengths": ["strength1", "strength2"],
  "improvements": ["improvement1", "improvement2"],
  "ideal_answer_summary": "brief summary of what a great answer looks like",
  "next_difficulty": "easy|medium|hard"
}}

Scoring guide: 0-40 = poor, 41-60 = needs work, 61-80 = good, 81-100 = excellent"""

    raw = await _call_gemini(prompt, json_mode=True)
    feedback = _as_object(_parse_json(raw))
    # Guard against a missing/partial score so the answer flow never 500s.
    try:
        feedback["score"] = max(0, min(100, int(feedback.get("score", 0))))
    except (TypeError, ValueError):
        feedback["score"] = 0
    feedback.setdefault("strengths", [])
    feedback.setdefault("improvements", [])
    feedback.setdefault("ideal_answer_summary", "")
    feedback.setdefault("next_difficulty", "medium")
    return feedback

async def generate_hint(question: str, answer_so_far: str, key_points: list) -> str:
    """Give a nudge without revealing the answer."""
    prompt = f"""A candidate is struggling with this interview question. Give a helpful hint that nudges them in the right direction WITHOUT giving away the answer.

QUESTION: {question}
WHAT THEY'VE WRITTEN SO FAR: {answer_so_far or "Nothing yet"}
KEY CONCEPTS TO COVER: {', '.join(key_points[:2])}

Write a single, concise hint (2-3 sentences max). Be encouraging. Don't mention the key points directly."""
    return await _call_gemini(prompt)

async def stream_feedback(question: str, answer: str) -> AsyncGenerator[str, None]:
    """Stream real-time feedback using SSE."""
    require_api_key()
    url = f"{GEMINI_BASE_URL}:streamGenerateContent?key={GEMINI_API_KEY}&alt=sse"
    prompt = f"""Give brief, encouraging real-time feedback on this interview answer as if you're a coach watching live.

QUESTION: {question}
ANSWER: {answer}

Write 3-4 sentences of constructive feedback. Start with what they did well."""

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.6, "maxOutputTokens": 300}
    }

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            async with client.stream("POST", url, json=payload) as resp:
                if resp.status_code >= 400:
                    raise GeminiError(
                        f"AI service error ({resp.status_code})", status_code=502
                    )
                async for line in resp.aiter_lines():
                    if line.startswith("data: "):
                        try:
                            chunk = json.loads(line[6:])
                            text = chunk["candidates"][0]["content"]["parts"][0].get("text", "")
                            if text:
                                yield text
                        except Exception:
                            continue
    except httpx.HTTPError as e:
        raise GeminiError(f"Could not reach the AI service: {e}") from e

async def generate_overall_summary(questions: list, answers: list, scores: list, job_title: str) -> dict:
    """Generate a final interview summary report."""
    qa_pairs = "\n".join([
        f"Q{i+1}: {q}\nA: {a}\nScore: {s}/100"
        for i, (q, a, s) in enumerate(zip(questions, answers, scores))
    ])

    prompt = f"""Summarize this complete mock interview for a {job_title} role.

{qa_pairs}

Return ONLY JSON:
{{
  "overall_score": <avg score integer>,
  "grade": "A|B|C|D|F",
  "headline": "one sentence summary of performance",
  "top_strengths": ["strength1", "strength2", "strength3"],
  "top_improvements": ["area1", "area2", "area3"],
  "category_scores": {{"technical": 0-100, "behavioral": 0-100, "communication": 0-100}},
  "readiness": "not_ready|needs_work|almost_ready|ready"
}}"""

    raw = await _call_gemini(prompt, json_mode=True)
    summary = _as_object(_parse_json(raw))
    try:
        summary["overall_score"] = max(0, min(100, int(summary.get("overall_score", 0))))
    except (TypeError, ValueError):
        summary["overall_score"] = 0
    summary.setdefault("grade", "C")
    summary.setdefault("headline", "Interview complete")
    summary.setdefault("top_strengths", [])
    summary.setdefault("top_improvements", [])
    summary.setdefault("category_scores", {})
    summary.setdefault("readiness", "needs_work")
    return summary
