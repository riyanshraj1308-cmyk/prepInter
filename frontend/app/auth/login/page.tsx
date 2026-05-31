'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { login as apiLogin } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'

export default function LoginPage() {
  const router = useRouter()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      const data = await apiLogin({ email, password })
      login(data.access_token, data.user)
      router.push('/dashboard')
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Login failed')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <Link href="/" className="block font-display text-2xl text-center mb-8">
          Prep<span className="text-[var(--signal)]">Pilot</span>
        </Link>

        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-8">
          <h1 className="font-display text-2xl mb-1">Welcome back</h1>
          <p className="text-[var(--text-muted)] text-sm mb-6">Sign in to access your interview history.</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-widest text-[var(--text-muted)] mb-2">Email</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)} required
                className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text)] focus:outline-none focus:border-[var(--signal)]/50 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-widest text-[var(--text-muted)] mb-2">Password</label>
              <input
                type="password" value={password} onChange={e => setPassword(e.target.value)} required
                className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text)] focus:outline-none focus:border-[var(--signal)]/50 transition-colors"
              />
            </div>
            {error && <p className="text-[var(--rust)] text-sm">{error}</p>}
            <button
              type="submit" disabled={loading}
              className="w-full bg-[var(--signal)] text-[var(--bg)] font-semibold py-3 rounded-xl hover:bg-[var(--signal-dark)] transition-colors disabled:opacity-50 text-sm"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-xs text-[var(--text-muted)] mt-6">
            No account?{' '}
            <Link href="/auth/register" className="text-[var(--signal)] hover:underline">Sign up free</Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
