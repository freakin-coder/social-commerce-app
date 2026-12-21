import { useState } from 'react'
import { api } from '../lib/api'
import { Modal, ErrorText } from './ui'

const EXAMPLE = `title,description,price,currency,category,stock,skinTypes,ingredients
Gentle Cleanser,"Creamy cleanser for daily use",14,USD,skincare,50,"dry,sensitive","glycerin,ceramides"
Oil Control Serum,"Niacinamide serum for shine",24,USD,skincare,80,"oily,combination","niacinamide,zinc"`

// Paste a CSV or JSON array of products; the backend auto-tags domain
// attributes (skin types, ingredients, …) with the local SLM.
export default function ImportProducts({ open, onClose, onImported }) {
  const [text, setText] = useState('')
  const [autoTag, setAutoTag] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function submit() {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      let body
      const trimmed = text.trim()
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        body = { products: JSON.parse(trimmed), autoTag }
      } else {
        body = { csv: trimmed, autoTag }
      }
      const res = await api.importProducts(body)
      setResult(res)
      if (res.imported > 0) onImported?.(res.products)
    } catch (e) {
      setError(e.message || 'Import failed — check the format')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Import product catalog">
      <div className="space-y-3">
        <p className="text-sm text-stone-500">
          Paste CSV (with a header row) or a JSON array. Columns: <code>title, description, price, currency, category, stock, imageUrl, affiliateUrl</code> plus domain attributes like{' '}
          <code>skinTypes</code> / <code>ingredients</code>.
        </p>
        <textarea className="input h-48 font-mono text-xs" placeholder={EXAMPLE} value={text} onChange={(e) => setText(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={autoTag} onChange={(e) => setAutoTag(e.target.checked)} />
          Auto-tag attributes with AI (skin types, ingredients) — may take a while for large catalogs
        </label>
        <ErrorText>{error}</ErrorText>
        {result && (
          <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            Imported {result.imported} product{result.imported === 1 ? '' : 's'}
            {result.tagged ? `, auto-tagged ${result.tagged} attribute sets` : ''}
            {result.errors?.length ? `, ${result.errors.length} row errors` : ''}.
            {result.errors?.length > 0 && <ul className="mt-1 list-inside list-disc text-xs">{result.errors.slice(0, 5).map((e) => <li key={e.row}>Row {e.row}: {e.error}</li>)}</ul>}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Close</button>
          <button className="btn-primary" disabled={busy || !text.trim()} onClick={submit}>
            {busy ? 'Importing… (AI tagging can be slow)' : 'Import'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
