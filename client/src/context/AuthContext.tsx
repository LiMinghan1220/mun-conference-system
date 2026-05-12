import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { authAPI } from '../services/api'

interface User {
  id: number
  username: string
  email: string
  real_name: string
  role: 'admin' | 'secretariat' | 'chair' | 'delegate'
  phone?: string
  institution?: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (data: Record<string, string>) => Promise<void>
  logout: () => void
  isAdmin: boolean
  isAdminOrSecretariat: boolean
  isChairOrAbove: boolean
}

const AuthContext = createContext<AuthContextType>(null!)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const savedUser = localStorage.getItem('user')
    if (token && savedUser) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]))
        if (payload.exp && Date.now() >= payload.exp * 1000) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
        } else {
          setUser(JSON.parse(savedUser))
        }
      } catch {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
      }
    }
    setLoading(false)
  }, [])

  const login = async (username: string, password: string) => {
    const res = await authAPI.login({ username, password })
    const { token, user: u } = res.data
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(u))
    setUser(u)
  }

  const register = async (data: Record<string, string>) => {
    const res = await authAPI.register(data)
    const { token, user: u } = res.data
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(u))
    setUser(u)
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  const isAdmin = user?.role === 'admin'
  const isAdminOrSecretariat = user?.role === 'admin' || user?.role === 'secretariat'
  const isChairOrAbove = isAdminOrSecretariat || user?.role === 'chair'

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, isAdmin, isAdminOrSecretariat, isChairOrAbove }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
