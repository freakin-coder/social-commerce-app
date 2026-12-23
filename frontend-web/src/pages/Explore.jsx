import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useInfiniteList } from '../hooks/useInfiniteList'
import FollowButton from '../components/FollowButton'
import PostCard from '../components/PostCard'
import { Avatar, EmptyState, Spinner } from '../components/ui'
import { SearchIcon } from '../components/Icons'

export default function Explore() {
  const [params, setParams] = useSearchParams()
  const tag = params.get('tag') || ''
  const [q, setQ] = useState(params.get('q') || '')
  const [users, setUsers] = useState([])

  useEffect(() => {
    const t = setTimeout(() => api.searchUsers(q).then((r) => setUsers(r.items)).catch(() => {}), 250)
    return () => clearTimeout(t)
  }, [q])

  const posts = useInfiniteList((cursor) => api.feed({ tag, q: tag ? '' : q, cursor, limit: 6 }), [tag, q])

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="relative">
        <SearchIcon className="absolute left-3 top-2.5 h-5 w-5 text-stone-400" />
        <input
          className="input rounded-full pl-10"
          placeholder="Search people and posts"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            if (tag) setParams({})
          }}
        />
      </div>

      <section>
        <h2 className="mb-3 font-bold">{q ? 'People' : 'Creators to follow'}</h2>
        <div className="card divide-y divide-stone-100">
          {users.slice(0, 8).map((u) => (
            <div key={u.id} className="flex items-center gap-3 p-3">
              <Link to={`/u/${u.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar user={u} size={44} showStatus />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{u.displayName || u.username}</p>
                  <p className="truncate text-xs text-stone-500">
                    @{u.username} · {u.followersCount} followers {u.category && <span className="capitalize">· {u.category}</span>}
                  </p>
                </div>
              </Link>
              <FollowButton username={u.username} isFollowing={u.isFollowing} small />
            </div>
          ))}
          {!users.length && <p className="p-4 text-sm text-stone-500">No people found.</p>}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-bold">{tag ? `#${tag}` : q ? 'Posts' : 'Latest posts'}</h2>
        <div className="space-y-4">
          {posts.items.map((p) => <PostCard key={p.id} post={p} />)}
        </div>
        {posts.loading && <Spinner />}
        {!posts.loading && !posts.items.length && <EmptyState title="No posts found" />}
        {posts.hasMore && <div ref={posts.sentinelRef} className="h-4" />}
      </section>
    </div>
  )
}
