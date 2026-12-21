import { useCallback, useEffect, useRef, useState } from 'react'

// Generic cursor-paginated list with an IntersectionObserver sentinel for infinite scroll.
export function useInfiniteList(fetchPage, deps = []) {
  const [items, setItems] = useState([])
  const [cursor, setCursor] = useState(null)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const loadingRef = useRef(false)
  const generation = useRef(0)

  const load = useCallback(
    async (reset = false) => {
      if (loadingRef.current && !reset) return
      const gen = reset ? ++generation.current : generation.current
      loadingRef.current = true
      setLoading(true)
      try {
        const res = await fetchPage(reset ? undefined : cursor)
        if (gen !== generation.current) return
        setItems((prev) => (reset ? res.items : [...prev, ...res.items]))
        setCursor(res.nextCursor)
        setHasMore(Boolean(res.nextCursor))
        setError('')
      } catch (e) {
        if (gen === generation.current) setError(e.message)
      } finally {
        if (gen === generation.current) {
          loadingRef.current = false
          setLoading(false)
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cursor, ...deps],
  )

  useEffect(() => {
    setItems([])
    setCursor(null)
    setHasMore(true)
    load(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const observer = useRef(null)
  const sentinelRef = useCallback(
    (node) => {
      if (observer.current) observer.current.disconnect()
      if (!node) return
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingRef.current) load()
      }, { rootMargin: '400px' })
      observer.current.observe(node)
    },
    [hasMore, load],
  )

  return { items, setItems, loading, hasMore, error, sentinelRef, reload: () => load(true) }
}
