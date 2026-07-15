import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'

interface DepartmentRef {
  id: number
  name: string
}

interface BranchRef {
  id: number
  branchName: string
}

interface RoleRef {
  id: number
  name: string
}

export interface AuthUser {
  id: number
  fullName: string
  email: string
  position: string
  status: 'ACTIVE' | 'INACTIVE'
  department: DepartmentRef
  branch: BranchRef | null
  role: RoleRef
}

interface AuthContextValue {
  user: AuthUser | null
  permissions: string[]
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [permissions, setPermissions] = useState<string[]>([])
  const [loading, setLoading] = useState<boolean>(true)

  async function refresh(): Promise<void> {
    try {
      const { data } = await api.get('/api/auth/me')
      setUser(data)
      setPermissions(data.permissions ?? [])
    } catch {
      setUser(null)
      setPermissions([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function login(email: string, password: string): Promise<void> {
    await api.post('/api/auth/login', { email, password })
    await refresh()
  }

  async function logout(): Promise<void> {
    await api.post('/api/auth/logout')
    setUser(null)
    setPermissions([])
  }

  return (
    <AuthContext.Provider value={{ user, permissions, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- useAuth is consumed by many components via this same file; splitting it out would require updating every import path for a purely cosmetic dev-experience rule.
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
