import { useState } from 'react'
import { api } from '../lib/api'
import { useInfiniteList } from '../hooks/useInfiniteList'
import ProductCard from '../components/ProductCard'
import ProductForm from '../components/ProductForm'
import ImportProducts from '../components/ImportProducts'
import { CATEGORIES, EmptyState, Spinner } from '../components/ui'

export default function Shop() {
  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const { items, setItems, loading, hasMore, sentinelRef } = useInfiniteList((cursor) => api.products({ category, q, cursor }), [category, q])

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Shop</h1>
          <p className="text-sm text-stone-500">Products recommended and sold by creators.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => setImporting(true)}>Import catalog</button>
          <button className="btn-primary" onClick={() => setCreating(true)}>+ Sell a product</button>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs rounded-full" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
        {['', ...CATEGORIES].map((c) => (
          <button
            key={c || 'all'}
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1 text-sm capitalize ${category === c ? 'bg-stone-900 text-white' : 'bg-white ring-1 ring-stone-200'}`}
          >
            {c || 'All'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      {loading && <Spinner />}
      {!loading && !items.length && <EmptyState title="No products found" />}
      {hasMore && <div ref={sentinelRef} className="h-4" />}
      <ProductForm open={creating} onClose={() => setCreating(false)} onSaved={(p) => setItems((x) => [p, ...x])} />
      <ImportProducts open={importing} onClose={() => setImporting(false)} onImported={(ps) => setItems((x) => [...ps.reverse(), ...x])} />
    </div>
  )
}
