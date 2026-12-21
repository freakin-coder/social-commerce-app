import { useCallback, useEffect, useRef, useState } from 'react'

// Cursor-paginated list for FlatList: call loadMore from onEndReached and refresh from RefreshControl.
export function useInfiniteList(fetchPage, deps = []) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [error, setError] = useState('')
  const fetchRef = useRef(fetchPage)
  const cursor = useRef(null)
  const more = useRef(true)
  const busy = useRef(false)
  const generation = useRef(0)

  useEffect(() => {
    fetchRef.current = fetchPage
  })

  const load = useCallback(async (mode) => {
    const reset = mode !== 'more'
    if (!reset && (busy.current || !more.current)) return
    const gen = reset ? ++generation.current : generation.current
    busy.current = true
    if (mode === 'refresh') setRefreshing(true)
    else setLoading(true)
    try {
      const res = await fetchRef.current(reset ? undefined : cursor.current)
      if (gen !== generation.current) return
      cursor.current = res.nextCursor || null
      more.current = Boolean(res.nextCursor)
      setHasMore(more.current)
      setItems((prev) => (reset ? res.items : [...prev, ...res.items]))
      setError('')
    } catch (e) {
      if (gen === generation.current) setError(e.message)
    } finally {
      if (gen === generation.current) {
        busy.current = false
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load('reset')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return {
    items,
    setItems,
    loading,
    refreshing,
    hasMore,
    error,
    loadMore: () => load('more'),
    refresh: () => load('refresh'),
  }
}
