import os
import json
import httpx
from typing import AsyncGenerator

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
GEMINI_BASE_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}"

async def _call_gemini(prompt: str, json_mode: bool = False) -> str:
    """Call Gemini and return the text response."""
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

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(url, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]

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
    return json.loads(raw)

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
    return json.loads(raw)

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
    url = f"{GEMINI_BASE_URL}:streamGenerateContent?key={GEMINI_API_KEY}&alt=sse"
    prompt = f"""Give brief, encouraging real-time feedback on this interview answer as if you're a coach watching live.

QUESTION: {question}
ANSWER: {answer}

Write 3-4 sentences of constructive feedback. Start with what they did well."""

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.6, "maxOutputTokens": 300}
    }

    async with httpx.AsyncClient(timeout=30) as client:
        async with client.stream("POST", url, json=payload) as resp:
            async for line in resp.aiter_lines():
                if line.startswith("data: "):
                    try:
                        chunk = json.loads(line[6:])
                        text = chunk["candidates"][0]["content"]["parts"][0].get("text", "")
                        if text:
                            yield text
                    except Exception:
                        continue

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
    return json.loads(raw)
