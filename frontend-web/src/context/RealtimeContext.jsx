import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { api, API_URL } from '../lib/api'
import { useAuth } from './AuthContext'

const RealtimeContext = createContext(null)

// Owns the Socket.io connection, presence map, unread badges and toast notifications.
export function RealtimeProvider({ children }) {
  const { token } = useAuth()
  const [socket, setSocket] = useState(null)
  const [connected, setConnected] = useState(false)
  const [presence, setPresence] = useState({})
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [toasts, setToasts] = useState([])
  const toastId = useRef(0)

  const pushToast = useCallback((toast) => {
    const id = ++toastId.current
    setToasts((t) => [...t, { ...toast, id }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  const refreshCounts = useCallback(() => {
    if (!token) return
    api.chatUnread().then((r) => setUnreadMessages(r.count)).catch(() => {})
    api.notificationsUnread().then((r) => setUnreadNotifications(r.count)).catch(() => {})
  }, [token])

  useEffect(() => {
    if (!token) return
    const s = io(API_URL || undefined, { auth: { token }, transports: ['websocket', 'polling'] })
    setSocket(s)
    s.on('connect', () => setConnected(true))
    s.on('disconnect', () => setConnected(false))
    s.on('presence', ({ userId, online }) => setPresence((p) => ({ ...p, [userId]: online })))
    s.on('message:new', () => api.chatUnread().then((r) => setUnreadMessages(r.count)).catch(() => {}))
    s.on('notification:new', (n) => {
      setUnreadNotifications((c) => c + (n.type === 'message' ? 0 : 1))
      pushToast(n)
    })
    refreshCounts()
    return () => {
      s.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [token, pushToast, refreshCounts])

  const isOnline = useCallback((user) => (user ? presence[user.id] ?? Boolean(user.isOnline) : false), [presence])

  return (
    <RealtimeContext.Provider
      value={{ socket, connected, isOnline, unreadMessages, unreadNotifications, setUnreadNotifications, refreshCounts, toasts }}
    >
      {children}
    </RealtimeContext.Provider>
  )
}

export const useRealtime = () => useContext(RealtimeContext)
