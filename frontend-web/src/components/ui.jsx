import { Link } from 'react-router-dom'
import { mediaUrl } from '../lib/api'
import { useRealtime } from '../context/RealtimeContext'

export function Avatar({ user, size = 40, showStatus = false, className = '' }) {
  const { isOnline } = useRealtime()
  const initials = (user?.displayName || user?.username || '?').slice(0, 1).toUpperCase()
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }}>
      {user?.avatarUrl ? (
        <img src={mediaUrl(user.avatarUrl)} alt={user.username} className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-purple-500 font-semibold text-white"
          style={{ fontSize: size * 0.42 }}
        >
          {initials}
        </span>
      )}
      {showStatus && (
        <span
          title={isOnline(user) ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 block rounded-full border-2 border-white ${isOnline(user) ? 'bg-emerald-500' : 'bg-stone-300'}`}
          style={{ width: Math.max(10, size / 4), height: Math.max(10, size / 4) }}
        />
      )}
    </span>
  )
}

export function UserLink({ user, className = '' }) {
  return (
    <Link to={`/u/${user.username}`} className={`font-semibold text-stone-900 hover:underline ${className}`}>
      {user.displayName || user.username}
    </Link>
  )
}

export const Spinner = ({ className = '' }) => (
  <div className={`flex justify-center py-6 ${className}`}>
    <span className="h-6 w-6 animate-spin rounded-full border-2 border-stone-300 border-t-brand-600" />
  </div>
)

export const EmptyState = ({ title, children }) => (
  <div className="card px-6 py-12 text-center">
    <p className="font-semibold text-stone-800">{title}</p>
    {children && <div className="mt-1 text-sm text-stone-500">{children}</div>}
  </div>
)

export const ErrorText = ({ children }) =>
  children ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p> : null

export function Modal({ open, onClose, title, children }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={onClose}>
      <div className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-5" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="btn-ghost px-2" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const CATEGORIES = ['cosmetics', 'fitness', 'fashion', 'food', 'marketplace', 'lifestyle']
