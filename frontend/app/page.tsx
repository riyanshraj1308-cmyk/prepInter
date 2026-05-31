'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowRight, Zap, Target, TrendingUp, ChevronDown } from 'lucide-react'
import { startInterview, createGuestSession } from '@/lib/api'
import Navbar from '@/components/layout/Navbar'

const DIFFICULTIES = [
  { value: 'easy', label: 'Entry Level', desc: 'Fundamentals & basics' },
  { value: 'medium', label: 'Mid-Level', desc: 'Depth & applied thinking' },
  { value: 'hard', label: 'Senior', desc: 'Complex, multi-part problems' },
]

const EXAMPLE_JDS = [
  "Senior React Engineer at a fintech startup. Must have 4+ years React, TypeScript, REST APIs, GraphQL, experience with financial data visualization...",
  "Data Scientist role requiring Python, ML/AI, pandas, scikit-learn, deep learning frameworks (PyTorch/TensorFlow), statistical analysis...",
  "Backend Engineer — Node.js, PostgreSQL, Redis, microservices architecture, AWS, Docker/Kubernetes, high-traffic systems experience preferred...",
]

export default function HomePage() {
  const router = useRouter()
  const [jd, setJd] = useState('')
  const [difficulty, setDifficulty] = useState('medium')
  const [numQ, setNumQ] = useState(5)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleStart = async () => {
    if (jd.trim().length < 50) {
      setError('Please paste a job description (at least 50 characters)')
      return
    }
    setError('')
    setLoading(true)
    try {
      // Ensure guest session exists
      let guestId = localStorage.getItem('pp_guest_id')
      if (!guestId) {
        const s = await createGuestSession()
        guestId = s.guest_session_id
        localStorage.setItem('pp_guest_id', guestId!)
      }

      const interview = await startInterview({
        job_description: jd,
        difficulty,
        num_questions: numQ,
        guest_session_id: guestId || undefined,
      })
      router.push(`/interview/${interview.id}`)
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to start interview. Check your connection.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Navbar />

      {/* Hero */}
      <section className="pt-24 pb-16 px-4 max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-full px-4 py-1.5 text-sm text-[var(--text-muted)] mb-6">
            <Zap size={12} className="text-[var(--signal)]" />
            Powered by Gemini AI
          </div>

          <h1 className="font-display text-5xl md:text-7xl leading-[0.95] mb-6 tracking-tight">
            Interviews tailored<br />
            <span className="italic text-[var(--signal)]">to the job.</span>
          </h1>

          <p className="text-[var(--text-muted)] text-lg max-w-xl mx-auto leading-relaxed">
            Paste any job description. Get a personalized mock interview in seconds — with live scoring, hints, and honest AI feedback.
          </p>
        </motion.div>

        {/* Main form card */}
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 md:p-8"
        >
          {/* JD Input */}
          <div className="mb-6">
            <label className="block text-xs uppercase tracking-widest text-[var(--text-muted)] mb-3">
              Job Description
            </label>
            <textarea
              value={jd}
              onChange={e => setJd(e.target.value)}
              placeholder="Paste the full job description here, or drop in a job posting URL (https://...)..."
              rows={6}
              className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-4 text-[var(--text)] placeholder-[var(--text-muted)] text-sm resize-none focus:outline-none focus:border-[var(--signal)] transition-colors font-mono"
            />
            {/* Example JD chips */}
            <div className="flex gap-2 mt-2 flex-wrap">
              {EXAMPLE_JDS.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => setJd(ex)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--signal)] border border-[var(--border)] hover:border-[var(--signal)] rounded-full px-3 py-1 transition-colors"
                >
                  Try example {i + 1}
                </button>
              ))}
            </div>
          </div>

          {/* Options row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {/* Difficulty */}
            <div>
              <label className="block text-xs uppercase tracking-widest text-[var(--text-muted)] mb-3">
                Difficulty
              </label>
              <div className="flex gap-2">
                {DIFFICULTIES.map(d => (
                  <button
                    key={d.value}
                    onClick={() => setDifficulty(d.value)}
                    className={`flex-1 py-3 px-2 rounded-xl border text-sm transition-all ${
                      difficulty === d.value
                        ? 'border-[var(--signal)] bg-[var(--signal)]/10 text-[var(--signal)]'
                        : 'border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border)]/80'
                    }`}
                  >
                    <div className="font-medium text-xs">{d.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Number of questions */}
            <div>
              <label className="block text-xs uppercase tracking-widest text-[var(--text-muted)] mb-3">
                Questions — <span className="text-[var(--signal)]">{numQ}</span>
              </label>
              <input
                type="range"
                min={3}
                max={10}
                value={numQ}
                onChange={e => setNumQ(Number(e.target.value))}
                className="w-full accent-[#E8FF47] mt-2"
              />
              <div className="flex justify-between text-xs text-[var(--text-muted)] mt-1">
                <span>3 (quick)</span>
                <span>10 (thorough)</span>
              </div>
            </div>
          </div>

          {error && (
            <p className="text-rust text-sm mb-4 bg-rust/10 border border-rust/20 rounded-lg px-4 py-2">
              {error}
            </p>
          )}

          <button
            onClick={handleStart}
            disabled={loading}
            className="w-full bg-[var(--signal)] text-[var(--bg)] font-semibold py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-[var(--signal-dark)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm tracking-wide"
          >
            {loading ? (
              <>
                <span className="inline-block w-4 h-4 border-2 border-[var(--bg)]/30 border-t-[var(--bg)] rounded-full animate-spin" />
                Generating your interview...
              </>
            ) : (
              <>
                Start Interview <ArrowRight size={16} />
              </>
            )}
          </button>

          <p className="text-center text-xs text-[var(--text-muted)] mt-3">
            No account needed. Sign up to save your results.
          </p>
        </motion.div>
      </section>

      {/* Feature strip */}
      <section className="py-16 px-4 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: Target, title: 'JD-Tailored Questions', desc: 'AI reads the job posting and generates questions specific to the role, stack, and seniority level.' },
            { icon: Zap, title: 'Real-time SSE Feedback', desc: 'Streaming feedback appears as you submit — no waiting. Scored across technical, behavioral, and communication.' },
            { icon: TrendingUp, title: 'Difficulty Progression', desc: 'Questions adapt based on your performance. Nail the basics and the AI pushes you harder.' },
          ].map(({ icon: Icon, title, desc }, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.1 }}
              className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6"
            >
              <div className="w-10 h-10 bg-[var(--signal)]/10 rounded-xl flex items-center justify-center mb-4">
                <Icon size={18} className="text-[var(--signal)]" />
              </div>
              <h3 className="font-display text-xl mb-2">{title}</h3>
              <p className="text-[var(--text-muted)] text-sm leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  )
}
