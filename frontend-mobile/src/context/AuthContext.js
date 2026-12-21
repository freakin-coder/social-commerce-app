import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, loadToken, setToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setTok] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    ;(async () => {
      const saved = await loadToken()
      if (saved) {
        try {
          const res = await api.me()
          setUser(res.user)
          setTok(saved)
        } catch {
          await setToken(null)
        }
      }
      setReady(true)
    })()
  }, [])

  const finish = useCallback(async (res) => {
    await setToken(res.token)
    setTok(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      ready,
      setUser,
      login: (identifier, password) => api.login({ identifier, password }).then(finish),
      signup: (data) => api.signup(data).then(finish),
      resetPassword: (resetToken, password) => api.resetPassword(resetToken, password).then(finish),
      logout: async () => {
        api.logout().catch(() => {})
        await setToken(null)
        setTok(null)
        setUser(null)
      },
    }),
    [user, token, ready, finish],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
