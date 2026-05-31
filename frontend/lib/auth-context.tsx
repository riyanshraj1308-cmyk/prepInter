'use client'
import { createContext, useContext, useState, useEffect, ReactNode } from 'react'

interface User { id: string; name: string; email: string }
interface AuthCtx {
  user: User | null
  token: string | null
  login: (token: string, user: User) => void
  logout: () => void
  isLoading: boolean
}

const AuthContext = createContext<AuthCtx>({
  user: null, token: null,
  login: () => {}, logout: () => {},
  isLoading: true,
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const t = localStorage.getItem('pp_token')
    const u = localStorage.getItem('pp_user')
    if (t && u) { setToken(t); setUser(JSON.parse(u)) }
    setIsLoading(false)
  }, [])

  const login = (t: string, u: User) => {
    localStorage.setItem('pp_token', t)
    localStorage.setItem('pp_user', JSON.stringify(u))
    setToken(t); setUser(u)
  }

  const logout = () => {
    localStorage.removeItem('pp_token')
    localStorage.removeItem('pp_user')
    setToken(null); setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
