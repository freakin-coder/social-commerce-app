import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useInfiniteList } from '../hooks/useInfiniteList'
import PostCard from '../components/PostCard'
import { CATEGORIES, EmptyState, ErrorText, Spinner } from '../components/ui'

export default function Feed() {
  const [scope, setScope] = useState('all')
  const [category, setCategory] = useState('')
  const { items, setItems, loading, hasMore, error, sentinelRef } = useInfiniteList(
    (cursor) => api.feed({ scope, category, cursor, limit: 5 }),
    [scope, category],
  )

  useEffect(() => {
    const onCreated = (e) => setItems((prev) => [e.detail, ...prev.filter((p) => p.id !== e.detail.id)])
    window.addEventListener('post:created', onCreated)
    return () => window.removeEventListener('post:created', onCreated)
  }, [setItems])

  const tab = (value, label) => (
    <button
      onClick={() => setScope(value)}
      className={`flex-1 border-b-2 py-3 text-sm font-semibold ${scope === value ? 'border-brand-600 text-stone-900' : 'border-transparent text-stone-500'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="mx-auto max-w-xl">
      <div className="sticky top-0 z-10 -mx-4 mb-4 bg-stone-50/90 px-4 backdrop-blur">
        <div className="flex">{tab('all', 'For you')}{tab('following', 'Following')}</div>
        <div className="flex gap-2 overflow-x-auto py-3">
          {['', ...CATEGORIES].map((c) => (
            <button
              key={c || 'all'}
              onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full px-3 py-1 text-sm capitalize ${category === c ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-200'}`}
            >
              {c || 'All'}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        {items.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            onDeleted={(id) => setItems((prev) => prev.filter((x) => x.id !== id))}
          />
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {loading && <Spinner />}
      {!loading && !items.length && (
        <EmptyState title="Nothing here yet">
          {scope === 'following' ? 'Follow creators to fill your feed.' : 'Be the first to post!'}
        </EmptyState>
      )}
      {hasMore && <div ref={sentinelRef} className="h-4" />}
      {!hasMore && items.length > 0 && <p className="py-6 text-center text-sm text-stone-400">You're all caught up ✨</p>}
    </div>
  )
}
