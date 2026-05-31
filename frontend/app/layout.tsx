import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/lib/auth-context'

export const metadata: Metadata = {
  title: 'PrepPilot — AI Mock Interviews from Job Descriptions',
  description: 'Paste any job description, get a personalized AI mock interview with real-time feedback, scoring, and improvement tips.',
  keywords: ['mock interview', 'AI interview', 'job preparation', 'interview practice'],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="grain">
      <body>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}
