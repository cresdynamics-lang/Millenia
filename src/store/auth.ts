import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, UserRole } from '@/types'
import { api } from '@/lib/api'

interface AuthState {
  user: User | null
  token: string | null
  login: (email: string, password: string) => Promise<boolean>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      login: async (email, password) => {
        try {
          const res = await api.login(email, password)
          api.setTokens(res.accessToken, res.refreshToken)
          const u = res.user as {
            id: string
            name: string
            email: string
            role: UserRole
            departmentId: string | null
          }
          set({
            user: {
              id: u.id,
              name: u.name,
              email: u.email,
              role: u.role,
              department: u.departmentId ? 'telecom' : 'all',
            },
            token: res.accessToken,
          })
          return true
        } catch {
          return false
        }
      },
      logout: async () => {
        try {
          await api.logout()
        } catch {
          // ignore
        }
        api.clearTokens()
        set({ user: null, token: null })
      },
    }),
    { name: 'millenia-auth' },
  ),
)

export function useAuth() {
  const user = useAuthStore((s) => s.user)
  const token = useAuthStore((s) => s.token)
  const login = useAuthStore((s) => s.login)
  const logout = useAuthStore((s) => s.logout)
  return {
    user,
    token,
    role: user?.role as UserRole | undefined,
    department: user?.department,
    isAuthenticated: !!user && !!token,
    login,
    logout: async () => { await logout() },
  }
}
