import { api } from '../lib/api'
import { useInfiniteList } from '../hooks/useInfiniteList'
import PostCard from '../components/PostCard'
import { EmptyState, Spinner } from '../components/ui'

export default function Saved() {
  const { items, loading, hasMore, sentinelRef } = useInfiniteList((cursor) => api.savedPosts(cursor), [])
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-black">Saved</h1>
      {items.map((p) => <PostCard key={p.id} post={p} />)}
      {loading && <Spinner />}
      {!loading && !items.length && <EmptyState title="No saved posts">Tap the bookmark on any post to save looks, workouts or recipes.</EmptyState>}
      {hasMore && <div ref={sentinelRef} className="h-4" />}
    </div>
  )
}
