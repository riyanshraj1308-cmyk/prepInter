'use client'
import { motion } from 'framer-motion'
import { CheckCircle, XCircle, Lightbulb } from 'lucide-react'
import ScoreRing from './ScoreRing'

interface FeedbackData {
  score: number
  strengths: string[]
  improvements: string[]
  ideal_answer_summary: string
  next_difficulty: string
}

export default function FeedbackCard({ feedback, answer }: { feedback: FeedbackData; answer: string }) {
  const scoreColor =
    feedback.score >= 80 ? '#4ade80' :
    feedback.score >= 60 ? '#E8FF47' :
    feedback.score >= 40 ? '#fb923c' : '#f87171'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 space-y-5"
    >
      {/* Score row */}
      <div className="flex items-center gap-5">
        <ScoreRing score={feedback.score} size={80} color={scoreColor} />
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--text-muted)] mb-1">Your Score</p>
          <p className="font-display text-4xl" style={{ color: scoreColor }}>{feedback.score}</p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Next difficulty: <span className="capitalize text-[var(--text)]">{feedback.next_difficulty}</span>
          </p>
        </div>
      </div>

      {/* Strengths */}
      {feedback.strengths.length > 0 && (
        <div>
          <p className="text-xs uppercase tracking-widest text-green-400 mb-2">Strengths</p>
          <ul className="space-y-1.5">
            {feedback.strengths.map((s, i) => (
              <li key={i} className="flex gap-2 text-sm text-[var(--text)]">
                <CheckCircle size={14} className="text-green-400 mt-0.5 shrink-0" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Improvements */}
      {feedback.improvements.length > 0 && (
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--rust)] mb-2">Improve On</p>
          <ul className="space-y-1.5">
            {feedback.improvements.map((s, i) => (
              <li key={i} className="flex gap-2 text-sm text-[var(--text)]">
                <XCircle size={14} className="text-[var(--rust)] mt-0.5 shrink-0" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Ideal answer */}
      <div className="bg-[var(--surface-2)] rounded-xl p-4">
        <div className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-[var(--signal)] mb-2">
          <Lightbulb size={12} /> Model Answer
        </div>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">{feedback.ideal_answer_summary}</p>
      </div>
    </motion.div>
  )
}
