import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { timeAgo } from '../lib/time'
import { useInfiniteList } from '../hooks/useInfiniteList'
import { useRealtime } from '../context/RealtimeContext'
import FollowButton from '../components/FollowButton'
import { Avatar, EmptyState, Spinner } from '../components/ui'

const VERB = {
  like: 'liked your post',
  comment: 'commented:',
  follow: 'started following you',
  message: 'sent you a message:',
}

export default function Notifications() {
  const { socket, setUnreadNotifications } = useRealtime()
  const { items, setItems, loading, hasMore, sentinelRef } = useInfiniteList((cursor) => api.notifications(cursor), [])

  useEffect(() => {
    api.readAllNotifications().then(() => setUnreadNotifications(0))
  }, [setUnreadNotifications])

  useEffect(() => {
    if (!socket) return
    const onNew = (n) => {
      setItems((prev) => [n, ...prev])
      api.readAllNotifications().then(() => setUnreadNotifications(0))
    }
    socket.on('notification:new', onNew)
    return () => socket.off('notification:new', onNew)
  }, [socket, setItems, setUnreadNotifications])

  const href = (n) => (n.post ? `/p/${n.post}` : n.conversation ? `/messages/${n.conversation}` : `/u/${n.actor.username}`)

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-black">Notifications</h1>
      <div className="card divide-y divide-stone-100">
        {items.map((n) => (
          <div key={n.id} className={`flex items-center gap-3 p-4 ${n.read ? '' : 'bg-brand-50/50'}`} data-testid="notification">
            <Link to={`/u/${n.actor.username}`}><Avatar user={n.actor} size={44} /></Link>
            <Link to={href(n)} className="min-w-0 flex-1 text-sm">
              <b>{n.actor.username}</b> {VERB[n.type]} {n.text && n.type !== 'like' && <span className="text-stone-600">{n.text}</span>}
              <span className="block text-xs text-stone-400">{timeAgo(n.createdAt)}</span>
            </Link>
            {n.type === 'follow' && <FollowButton username={n.actor.username} isFollowing={false} small />}
          </div>
        ))}
        {!loading && !items.length && <EmptyState title="No notifications yet" />}
      </div>
      {loading && <Spinner />}
      {hasMore && <div ref={sentinelRef} className="h-4" />}
    </div>
  )
}
