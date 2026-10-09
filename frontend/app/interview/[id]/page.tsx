'use client'
import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { getInterview, submitAnswer, getHint } from '@/lib/api'
import { Lightbulb, Mic, MicOff, Send, ChevronRight, Clock } from 'lucide-react'
import ScoreRing from '@/components/interview/ScoreRing'
import FeedbackCard from '@/components/interview/FeedbackCard'

interface Question { id: string; text: string; category: string; difficulty: string; order: number }
interface Interview {
  id: string; job_title: string; difficulty: string
  questions: Question[]; status: string
}
interface FeedbackData {
  score: number; strengths: string[]; improvements: string[]
  ideal_answer_summary: string; next_difficulty: string
}

export default function InterviewPage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const [interview, setInterview] = useState<Interview | null>(null)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<FeedbackData | null>(null)
  const [hint, setHint] = useState('')
  const [actionError, setActionError] = useState('')
  const [loading, setLoading] = useState(false)
  const [hintLoading, setHintLoading] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [questionStart, setQuestionStart] = useState(Date.now())
  const [isListening, setIsListening] = useState(false)
  const [scores, setScores] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const recognitionRef = useRef<any>(null)
  const timerRef = useRef<any>(null)

  useEffect(() => {
    getInterview(params.id).then(setInterview).catch(() => router.push('/'))
  }, [params.id])

  useEffect(() => {
    timerRef.current = setInterval(() => setElapsed(Date.now() - questionStart), 1000)
    return () => clearInterval(timerRef.current)
  }, [questionStart])

  const resetForNext = () => {
    setAnswer('')
    setFeedback(null)
    setHint('')
    setActionError('')
    setElapsed(0)
    setQuestionStart(Date.now())
  }

  const handleSubmit = async () => {
    if (!answer.trim() || !interview) return
    setLoading(true)
    const q = interview.questions[currentIdx]
    try {
      const result = await submitAnswer(params.id, {
        question_id: q.id,
        answer,
        time_taken_seconds: Math.floor(elapsed / 1000),
      })
      setFeedback(result.feedback)
      setScores(prev => [...prev, result.score])
      if (result.is_complete) setDone(true)
    } catch (e: any) {
      console.error(e)
      setActionError(e?.response?.data?.detail || 'Could not submit your answer. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleNext = () => {
    if (!interview) return
    if (done) {
      router.push(`/interview/${params.id}/results`)
      return
    }
    setCurrentIdx(i => i + 1)
    resetForNext()
  }

  const handleHint = async () => {
    if (!interview) return
    setHintLoading(true)
    const q = interview.questions[currentIdx]
    try {
      const { hint: h } = await getHint(params.id, { question_id: q.id, answer_so_far: answer })
      setHint(h)
    } catch (e: any) {
      console.error(e)
      setActionError(e?.response?.data?.detail || 'Could not get a hint right now. Please try again.')
    } finally { setHintLoading(false) }
  }

  const toggleSpeech = useCallback(() => {
    if (typeof window === 'undefined') return
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) return

    if (isListening) {
      recognitionRef.current?.stop()
      setIsListening(false)
      return
    }
    const rec = new SpeechRecognition()
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (e: any) => {
      const transcript = Array.from(e.results).map((r: any) => r[0].transcript).join('')
      setAnswer(transcript)
    }
    rec.onend = () => setIsListening(false)
    rec.start()
    recognitionRef.current = rec
    setIsListening(true)
  }, [isListening])

  if (!interview) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-signal/30 border-t-[var(--signal)] rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[var(--text-muted)] text-sm">Loading your interview...</p>
        </div>
      </div>
    )
  }

  const q = interview.questions[currentIdx]
  const progress = ((currentIdx + (feedback ? 1 : 0)) / interview.questions.length) * 100
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null
  const formatTime = (ms: number) => {
    const s = Math.floor(ms / 1000)
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Progress bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-[var(--surface-2)]">
        <motion.div
          className="h-full bg-[var(--signal)]"
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      {/* Header */}
      <div className="fixed top-0.5 left-0 right-0 z-40 bg-ink-800/90 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <div>
            <p className="font-display text-sm">{interview.job_title}</p>
            <p className="text-xs text-[var(--text-muted)]">
              Question {Math.min(currentIdx + 1, interview.questions.length)} of {interview.questions.length}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {avgScore !== null && (
              <div className="text-right">
                <p className="text-xs text-[var(--text-muted)]">Avg. Score</p>
                <p className="text-[var(--signal)] font-mono font-medium">{avgScore}</p>
              </div>
            )}
            <div className="flex items-center gap-1 text-[var(--text-muted)] font-mono text-sm">
              <Clock size={12} />
              {formatTime(elapsed)}
            </div>
          </div>
        </div>
      </div>

      <div className="pt-20 pb-12 px-4 max-w-3xl mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIdx}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.3 }}
          >
            {/* Category badge */}
            <div className="flex gap-2 mb-6 mt-2">
              <span className="text-xs uppercase tracking-widest border border-[var(--border)] rounded-full px-3 py-1 text-[var(--text-muted)]">
                {q.category.replace('_', ' ')}
              </span>
              <span className={`text-xs uppercase tracking-widest rounded-full px-3 py-1 ${
                q.difficulty === 'easy' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                q.difficulty === 'medium' ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20' :
                'bg-rust/10 text-[var(--rust)] border border-rust/20'
              }`}>
                {q.difficulty}
              </span>
            </div>

            {/* Question */}
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 md:p-8 mb-6">
              <p className="font-display text-2xl md:text-3xl leading-tight">{q.text}</p>
            </div>

            {/* Hint */}
            {hint && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-signal/5 border border-signal/20 rounded-xl p-4 mb-4 flex gap-3"
              >
                <Lightbulb size={16} className="text-[var(--signal)] mt-0.5 shrink-0" />
                <p className="text-sm text-[var(--text)] leading-relaxed">{hint}</p>
              </motion.div>
            )}

            {/* Answer area (only if no feedback yet) */}
            {!feedback ? (
              <div className="space-y-3">
                <div className="relative">
                  <textarea
                    value={answer}
                    onChange={e => setAnswer(e.target.value)}
                    placeholder="Type your answer here... or use the mic button to speak."
                    rows={7}
                    className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 pr-14 text-[var(--text)] placeholder-[var(--text-muted)] text-sm resize-none focus:outline-none focus:border-signal/50 transition-colors"
                  />
                  <button
                    onClick={toggleSpeech}
                    className={`absolute top-4 right-4 p-2 rounded-lg transition-colors ${
                      isListening
                        ? 'bg-rust/20 text-[var(--rust)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                    title="Toggle speech input"
                  >
                    {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleHint}
                    disabled={hintLoading}
                    className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] border border-[var(--border)] hover:border-signal/30 hover:text-[var(--signal)] rounded-xl px-4 py-2.5 transition-colors disabled:opacity-50"
                  >
                    <Lightbulb size={14} />
                    {hintLoading ? 'Thinking...' : 'Get Hint'}
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={loading || !answer.trim()}
                    className="flex-1 flex items-center justify-center gap-2 bg-[var(--signal)] text-[var(--bg)] font-semibold py-2.5 rounded-xl hover:bg-[var(--signal-dark)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                  >
                    {loading ? (
                      <span className="w-4 h-4 border-2 border-ink-800/30 border-t-[var(--bg)] rounded-full animate-spin" />
                    ) : (
                      <><Send size={14} /> Submit Answer</>
                    )}
                  </button>
                </div>

                {actionError && (
                  <p className="text-[var(--rust)] text-sm bg-rust/10 border border-rust/20 rounded-xl px-4 py-2.5">
                    {actionError}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <FeedbackCard feedback={feedback} answer={answer} />
                <button
                  onClick={handleNext}
                  className="w-full flex items-center justify-center gap-2 bg-[var(--signal)] text-[var(--bg)] font-semibold py-3.5 rounded-xl hover:bg-[var(--signal-dark)] transition-colors text-sm"
                >
                  {done ? 'View Full Results' : 'Next Question'}
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
