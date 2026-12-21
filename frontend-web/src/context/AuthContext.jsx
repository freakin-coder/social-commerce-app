import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setTokenState] = useState(getToken())
  const [loading, setLoading] = useState(Boolean(getToken()))

  useEffect(() => {
    if (!token) return
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => {
        setToken(null)
        setTokenState(null)
      })
      .finally(() => setLoading(false))
  }, [token])

  const handleAuth = useCallback(({ token: t, user: u }) => {
    setToken(t)
    setTokenState(t)
    setUser(u)
    return u
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login: async (identifier, password) => handleAuth(await api.login({ identifier, password })),
      signup: async (data) => handleAuth(await api.signup(data)),
      completeReset: handleAuth,
      logout: () => {
        setToken(null)
        setTokenState(null)
        setUser(null)
      },
      setUser,
    }),
    [user, token, loading, handleAuth],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
