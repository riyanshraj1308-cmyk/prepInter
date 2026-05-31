'use client'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { LogOut, LayoutDashboard } from 'lucide-react'

export default function Navbar() {
  const { user, logout } = useAuth()

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-[var(--bg)]/80 backdrop-blur-md border-b border-[var(--border)]">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="font-display text-xl tracking-tight">
          Prep<span className="text-[var(--signal)]">Pilot</span>
        </Link>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
              >
                <LayoutDashboard size={14} />
                Dashboard
              </Link>
              <span className="text-[var(--text-muted)] text-sm">{user.name}</span>
              <button
                onClick={logout}
                className="text-[var(--text-muted)] hover:text-[var(--rust)] transition-colors"
              >
                <LogOut size={14} />
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="text-sm text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">
                Log in
              </Link>
              <Link
                href="/auth/register"
                className="text-sm bg-[var(--signal)] text-[var(--bg)] px-4 py-1.5 rounded-full font-medium hover:bg-[var(--signal-dark)] transition-colors"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
