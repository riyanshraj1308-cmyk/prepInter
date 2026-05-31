# PrepPilot — AI Mock Interviews from Job Descriptions

> Paste any job description → get a personalized mock interview with real-time AI feedback, hint system, and difficulty progression.

![PrepPilot](https://img.shields.io/badge/AI-Gemini%201.5%20Flash-blue?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-FastAPI%20%2B%20Next.js%2014-green?style=flat-square)
![DB](https://img.shields.io/badge/DB-MongoDB%20Atlas-brightgreen?style=flat-square)

---

## What it does

PrepPilot reads a job posting (pasted text or URL), extracts the role requirements, and generates a fully tailored mock interview — specific to the technology stack, seniority level, and domain in the JD.

Unlike resume-driven tools, PrepPilot works from **the employer's perspective**: what would *this company* actually ask for *this role*?

### Features

- **JD-driven question generation** — questions are specific to the role, not generic
- **Three difficulty modes** — Entry, Mid-Level, Senior
- **Real-time SSE streaming feedback** — feedback appears as you submit, no waiting
- **Hint system** — stuck? get a nudge without the full answer
- **Difficulty progression** — AI adapts next questions based on your score
- **Speech-to-text** — answer via browser microphone
- **Guest mode** — no account needed (session stored in memory)
- **Dashboard** — registered users get history, avg score, and category breakdown
- **Vercel-ready frontend** — deploy in one command

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | FastAPI (Python 3.11) |
| Frontend | Next.js 14 (App Router) + TypeScript |
| Database | MongoDB Atlas (Motor async driver) |
| AI | Google Gemini 1.5 Flash |
| Auth | Custom JWT (python-jose + bcrypt) |
| Real-time | Server-Sent Events (SSE) |
| Styling | Tailwind CSS + Framer Motion |
| Deploy | Vercel (frontend) + Railway/Render (backend) |

---

## Project Structure

```
prep-pilot/
├── backend/
│   ├── main.py                 # FastAPI app + CORS
│   ├── requirements.txt
│   ├── .env.example
│   ├── core/
│   │   ├── database.py         # MongoDB Motor connection
│   │   └── security.py         # JWT + password hashing
│   ├── models/
│   │   └── schemas.py          # Pydantic request/response models
│   ├── routers/
│   │   ├── auth.py             # Register / Login
│   │   ├── sessions.py         # Guest sessions + user stats
│   │   └── interviews.py       # Core interview logic + SSE
│   └── services/
│       ├── gemini_service.py   # All Gemini API calls
│       └── jd_parser.py        # URL fetching + job title extraction
│
└── frontend/
    ├── app/
    │   ├── page.tsx            # Landing page + JD input form
    │   ├── dashboard/page.tsx  # User dashboard
    │   ├── auth/login/         # Login page
    │   ├── auth/register/      # Register page
    │   └── interview/[id]/
    │       ├── page.tsx        # Live interview UI
    │       └── results/page.tsx # Post-interview summary
    ├── components/
    │   ├── interview/
    │   │   ├── FeedbackCard.tsx
    │   │   └── ScoreRing.tsx
    │   └── layout/
    │       └── Navbar.tsx
    ├── lib/
    │   ├── api.ts              # Axios API client
    │   └── auth-context.tsx    # Auth state (React context)
    ├── vercel.json
    └── next.config.js
```

---

## Local Development

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Fill in MONGODB_URI, GEMINI_API_KEY, JWT_SECRET

uvicorn main:app --reload --port 8000
```

Backend runs at `http://localhost:8000`
API docs at `http://localhost:8000/docs`

### 2. Frontend

```bash
cd frontend
npm install

cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:8000

npm run dev
```

Frontend runs at `http://localhost:3000`

---

## Environment Variables

### Backend (`backend/.env`)

```env
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net
MONGODB_DB=preppilot
JWT_SECRET=use-a-long-random-secret-here
JWT_EXPIRATION_MINUTES=1440
FRONTEND_URL=http://localhost:3000
GEMINI_API_KEY=your_google_ai_studio_key
GEMINI_MODEL=gemini-1.5-flash
```

Get a free Gemini API key at [aistudio.google.com](https://aistudio.google.com)

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=https://your-backend.railway.app
```

---

## Deployment

### Frontend → Vercel

```bash
cd frontend
npx vercel --prod
```

Set environment variable in Vercel dashboard:
- `NEXT_PUBLIC_API_URL` = your Railway/Render backend URL

### Backend → Railway

1. Create a new Railway project
2. Connect this repo, set root to `backend/`
3. Add a start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add all environment variables from `.env.example`
5. Add a MongoDB Atlas plugin or use Atlas free tier

### Backend → Render

1. New Web Service → connect repo
2. Root Directory: `backend`
3. Build Command: `pip install -r requirements.txt`
4. Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Add environment variables

---

## API Overview

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login, get JWT |
| POST | `/api/sessions/guest` | Create guest session ID |
| GET | `/api/sessions/me/stats` | User stats (auth required) |
| GET | `/api/sessions/me/interviews` | Interview history (auth required) |
| POST | `/api/interviews/start` | Start a new interview |
| POST | `/api/interviews/{id}/answers` | Submit answer, get feedback |
| POST | `/api/interviews/{id}/hint` | Get a hint for a question |
| GET | `/api/interviews/{id}/stream-feedback` | SSE streaming feedback |
| GET | `/api/interviews/{id}` | Get full interview data |

---

## Security Notes

- Never commit `.env` files
- Use a long random `JWT_SECRET` in production
- Rotate any key that's been exposed
- MongoDB Atlas: use IP allowlist in production

---

## License

MIT
