import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useRealtime } from '../context/RealtimeContext'
import { BagIcon, BellIcon, BookmarkIcon, ChatIcon, HomeIcon, LogoutIcon, PlusIcon, SearchIcon, SparklesIcon, UserIcon } from './Icons'
import { Avatar } from './ui'
import PostComposer from './PostComposer'

const Badge = ({ count }) =>
  count > 0 ? (
    <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-brand-600 px-1.5 text-center text-[11px] font-bold leading-5 text-white">
      {count > 99 ? '99+' : count}
    </span>
  ) : null

function Toasts() {
  const { toasts } = useRealtime()
  const verb = { like: 'liked your post', comment: 'commented on your post', follow: 'started following you', message: 'sent you a message' }
  return (
    <div className="fixed right-4 top-4 z-50 space-y-2">
      {toasts.map((t) => (
        <div key={t.id} className="card flex w-72 items-center gap-3 p-3 shadow-lg" role="status">
          <Avatar user={t.actor} size={36} />
          <p className="text-sm">
            <b>{t.actor?.username}</b> {verb[t.type]}
            {t.text && <span className="block truncate text-stone-500">{t.text}</span>}
          </p>
        </div>
      ))}
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const { unreadMessages, unreadNotifications, connected } = useRealtime()
  const [composing, setComposing] = useState(false)
  const navigate = useNavigate()

  const nav = [
    { to: '/', label: 'Home', icon: HomeIcon, end: true },
    { to: '/explore', label: 'Explore', icon: SearchIcon },
    { to: '/shop', label: 'Shop', icon: BagIcon },
    { to: '/advisor', label: 'Advisor', icon: SparklesIcon },
    { to: '/messages', label: 'Messages', icon: ChatIcon, badge: unreadMessages },
    { to: '/notifications', label: 'Notifications', icon: BellIcon, badge: unreadNotifications },
    { to: '/saved', label: 'Saved', icon: BookmarkIcon },
    { to: `/u/${user?.username}`, label: 'Profile', icon: UserIcon },
  ]

  const linkCls = ({ isActive }) =>
    `flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] transition hover:bg-stone-100 ${isActive ? 'font-bold text-stone-900' : 'text-stone-700'}`

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-stone-200 px-3 py-6 md:flex">
        <Link to="/" className="mb-6 flex items-center gap-2 px-4 text-2xl font-black tracking-tight">
          <img src="/favicon.svg" alt="" className="h-8 w-8" /> Vibe
        </Link>
        <nav className="space-y-1">
          {nav.map(({ to, label, icon: Icon, badge, end }) => (
            <NavLink key={label} to={to} end={end} className={linkCls}>
              <span className="relative">
                <Icon className="h-6 w-6" />
                <Badge count={badge} />
              </span>
              {label}
            </NavLink>
          ))}
        </nav>
        <button className="btn-primary mt-4 py-3" onClick={() => setComposing(true)}>
          <PlusIcon className="h-5 w-5" /> Create
        </button>
        <div className="mt-auto flex items-center gap-3 px-2">
          <Avatar user={user} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.displayName}</p>
            <p className="truncate text-xs text-stone-500">
              <span className={`mr-1 inline-block h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-stone-300'}`} />
              {connected ? 'Online' : 'Connecting…'}
            </p>
          </div>
          <button
            className="btn-ghost px-2"
            title="Log out"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            <LogoutIcon className="h-5 w-5" />
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-24 pt-4 md:px-8 md:pb-8">
        {/* Mobile top bar: destinations the bottom bar has no room for */}
        <header className="sticky top-0 z-30 -mx-4 -mt-4 mb-4 flex items-center gap-1 border-b border-stone-200 bg-white/95 px-4 py-2 backdrop-blur md:hidden">
          <Link to="/" className="mr-auto flex items-center gap-2 text-xl font-black tracking-tight">
            <img src="/favicon.svg" alt="" className="h-7 w-7" /> Vibe
          </Link>
          {[nav[2], nav[3], nav[5], nav[6]].map((item) => (
            <NavLink key={item.label} to={item.to} aria-label={item.label} className={({ isActive }) => `relative p-2 ${isActive ? 'text-brand-600' : 'text-stone-600'}`}>
              <item.icon className="h-6 w-6" />
              <Badge count={item.badge} />
            </NavLink>
          ))}
          <button
            className="p-2 text-stone-600"
            aria-label="Log out"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            <LogoutIcon className="h-6 w-6" />
          </button>
        </header>
        <Outlet />
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-stone-200 bg-white py-2 md:hidden">
        {[nav[0], nav[1], null, nav[4], nav[7]].map((item) =>
          item ? (
            <NavLink key={item.label} to={item.to} end={item.end} className={({ isActive }) => `relative p-2 ${isActive ? 'text-brand-600' : 'text-stone-600'}`}>
              <item.icon className="h-6 w-6" />
              <Badge count={item.badge} />
            </NavLink>
          ) : (
            <button key="create" className="rounded-full bg-brand-600 p-2 text-white" onClick={() => setComposing(true)} aria-label="Create post">
              <PlusIcon className="h-6 w-6" />
            </button>
          ),
        )}
      </nav>

      <PostComposer
        open={composing}
        onClose={() => setComposing(false)}
        onSaved={(p) => {
          window.dispatchEvent(new CustomEvent('post:created', { detail: p }))
          navigate('/')
        }}
      />
      <Toasts />
    </div>
  )
}
