from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum

class Difficulty(str, Enum):
    easy = "easy"
    medium = "medium"
    hard = "hard"

# Auth
class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

# Interview
class StartInterviewRequest(BaseModel):
    job_description: str = Field(min_length=50)
    difficulty: Difficulty = Difficulty.medium
    num_questions: int = Field(default=5, ge=3, le=10)
    guest_session_id: Optional[str] = None

class SubmitAnswerRequest(BaseModel):
    question_id: str
    answer: str
    time_taken_seconds: int = 0

class HintRequest(BaseModel):
    question_id: str
    answer_so_far: Optional[str] = ""

# Responses
class QuestionOut(BaseModel):
    id: str
    text: str
    category: str
    difficulty: str
    order: int

class FeedbackOut(BaseModel):
    score: int
    strengths: List[str]
    improvements: List[str]
    ideal_answer_summary: str

class InterviewStats(BaseModel):
    total_interviews: int
    avg_score: float
    best_score: int
    categories_breakdown: dict
