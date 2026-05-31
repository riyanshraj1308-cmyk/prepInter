'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { getInterview } from '@/lib/api'
import ScoreRing from '@/components/interview/ScoreRing'
import Link from 'next/link'
import { ArrowRight, RotateCcw } from 'lucide-react'

const GRADE_COLOR: Record<string, string> = {
  A: '#4ade80', B: '#E8FF47', C: '#fb923c', D: '#f87171', F: '#ef4444'
}
const READINESS_LABEL: Record<string, string> = {
  not_ready: 'Keep Practicing', needs_work: 'Getting There',
  almost_ready: 'Almost Ready', ready: 'Interview Ready 🎉'
}

export default function ResultsPage({ params }: { params: { id: string } }) {
  const [data, setData] = useState<any>(null)
  const router = useRouter()

  useEffect(() => {
    getInterview(params.id).then(d => {
      if (d.status !== 'completed') router.push(`/interview/${params.id}`)
      else setData(d)
    }).catch(() => router.push('/'))
  }, [params.id])

  if (!data) return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-[var(--signal)]/30 border-t-[var(--signal)] rounded-full animate-spin" />
    </div>
  )

  const s = data.summary
  const gradeColor = GRADE_COLOR[s?.grade] || '#E8FF47'
  const catScores = s?.category_scores || {}

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          {/* Hero score */}
          <div className="text-center mb-10">
            <p className="text-xs uppercase tracking-widest text-[var(--text-muted)] mb-6">Interview Complete</p>
            <div className="flex justify-center mb-4 relative">
              <ScoreRing score={s?.overall_score || 0} size={140} color={gradeColor} strokeWidth={7} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-4xl" style={{ color: gradeColor }}>{s?.grade}</span>
                <span className="text-xs text-[var(--text-muted)]">{s?.overall_score}/100</span>
              </div>
            </div>
            <h1 className="font-display text-3xl mb-2">{s?.headline}</h1>
            <span className={`text-sm px-4 py-1.5 rounded-full border ${
              s?.readiness === 'ready' ? 'border-green-500/30 bg-green-500/10 text-green-400' :
              'border-[var(--signal)]/30 bg-[var(--signal)]/10 text-[var(--signal)]'
            }`}>
              {READINESS_LABEL[s?.readiness] || 'Complete'}
            </span>
          </div>

          {/* Category scores */}
          {Object.keys(catScores).length > 0 && (
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 mb-4">
              <p className="text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">By Category</p>
              <div className="space-y-3">
                {Object.entries(catScores).map(([cat, score]: [string, any]) => (
                  <div key={cat}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="capitalize">{cat}</span>
                      <span className="font-mono text-[var(--signal)]">{score}</span>
                    </div>
                    <div className="h-1.5 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: 'var(--signal)' }}
                        initial={{ width: 0 }}
                        animate={{ width: `${score}%` }}
                        transition={{ duration: 0.8, delay: 0.2 }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Strengths & improvements */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-[var(--surface)] border border-green-500/20 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-widest text-green-400 mb-3">Top Strengths</p>
              <ul className="space-y-2">
                {(s?.top_strengths || []).map((str: string, i: number) => (
                  <li key={i} className="text-sm text-[var(--text)] flex gap-2">
                    <span className="text-green-400 mt-0.5">✓</span>{str}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-[var(--surface)] border border-[var(--rust)]/20 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-widest text-[var(--rust)] mb-3">Work On</p>
              <ul className="space-y-2">
                {(s?.top_improvements || []).map((imp: string, i: number) => (
                  <li key={i} className="text-sm text-[var(--text)] flex gap-2">
                    <span className="text-[var(--rust)] mt-0.5">→</span>{imp}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* CTA */}
          <div className="flex gap-3">
            <Link href="/" className="flex-1">
              <button className="w-full flex items-center justify-center gap-2 border border-[var(--border)] text-[var(--text-muted)] py-3.5 rounded-xl hover:border-[var(--signal)]/30 hover:text-[var(--text)] transition-colors text-sm">
                <RotateCcw size={14} /> Try Another JD
              </button>
            </Link>
            <Link href="/auth/register" className="flex-1">
              <button className="w-full flex items-center justify-center gap-2 bg-[var(--signal)] text-[var(--bg)] font-semibold py-3.5 rounded-xl hover:bg-[var(--signal-dark)] transition-colors text-sm">
                Save to Dashboard <ArrowRight size={14} />
              </button>
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
