'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/auth-context'
import { getMyStats, getMyInterviews } from '@/lib/api'
import { Plus, TrendingUp, Target, Award } from 'lucide-react'
import ScoreRing from '@/components/interview/ScoreRing'
import Navbar from '@/components/layout/Navbar'

export default function DashboardPage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const [stats, setStats] = useState<any>(null)
  const [interviews, setInterviews] = useState<any[]>([])

  useEffect(() => {
    if (!isLoading && !user) router.push('/auth/login')
  }, [user, isLoading])

  useEffect(() => {
    if (user) {
      getMyStats().then(setStats).catch(console.error)
      getMyInterviews().then(d => setInterviews(d.interviews || [])).catch(console.error)
    }
  }, [user])

  if (isLoading || !user) return null

  const hasData = (stats?.total_interviews ?? 0) > 0
  const STAT_CARDS = [
    { icon: Target, label: 'Total Interviews', value: stats?.total_interviews ?? '—', color: 'text-[var(--signal)]' },
    { icon: TrendingUp, label: 'Avg. Score', value: hasData ? `${stats.avg_score}` : '—', color: 'text-blue-400' },
    { icon: Award, label: 'Best Score', value: hasData ? stats.best_score : '—', color: 'text-green-400' },
  ]

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Navbar />
      <div className="pt-20 pb-12 px-4 max-w-4xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="font-display text-3xl">Hey, {user.name.split(' ')[0]}</h1>
              <p className="text-[var(--text-muted)] text-sm mt-1">Here's your interview performance.</p>
            </div>
            <Link href="/">
              <button className="flex items-center gap-2 bg-[var(--signal)] text-[var(--bg)] text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-[var(--signal-dark)] transition-colors">
                <Plus size={14} /> New Interview
              </button>
            </Link>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            {STAT_CARDS.map(({ icon: Icon, label, value, color }) => (
              <div key={label} className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5">
                <Icon size={18} className={`${color} mb-3`} />
                <p className={`font-display text-3xl ${color}`}>{value}</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">{label}</p>
              </div>
            ))}
          </div>

          {/* Category breakdown */}
          {stats?.categories_breakdown && Object.keys(stats.categories_breakdown).length > 0 && (
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 mb-6">
              <p className="text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">By Category</p>
              <div className="space-y-3">
                {Object.entries(stats.categories_breakdown).map(([cat, score]: [string, any]) => (
                  <div key={cat}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="capitalize">{cat}</span>
                      <span className="font-mono text-[var(--signal)]">{score}</span>
                    </div>
                    <div className="h-1.5 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-[var(--signal)] rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${score}%` }}
                        transition={{ duration: 0.8 }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interview history */}
          <div>
            <p className="text-xs uppercase tracking-widest text-[var(--text-muted)] mb-4">Past Interviews</p>
            {interviews.length === 0 ? (
              <div className="text-center py-12 text-[var(--text-muted)] text-sm">
                No interviews yet. <Link href="/" className="text-[var(--signal)] hover:underline">Start one now →</Link>
              </div>
            ) : (
              <div className="space-y-3">
                {interviews.map((iv) => (
                  <Link key={iv.id} href={`/interview/${iv.id}/results`}>
                    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 hover:border-signal/30 transition-colors flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{iv.job_title || 'Interview'}</p>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 capitalize">
                          {iv.difficulty} · {iv.status} · {new Date(iv.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {iv.overall_score !== undefined && (
                          <span className="font-mono text-[var(--signal)] font-medium">{iv.overall_score}</span>
                        )}
                        {iv.grade && (
                          <span className="text-sm font-display text-[var(--text-muted)]">{iv.grade}</span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
