import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import ImageUploader from './ImageUploader'
import { CATEGORIES, ErrorText, Modal } from './ui'

const empty = { title: '', description: '', price: '', currency: 'USD', category: '', affiliateUrl: '', stock: 0, isActive: true, images: [] }

export default function ProductForm({ open, onClose, product, onSaved }) {
  const [v, setV] = useState(empty)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setV(product ? { ...empty, ...product } : empty)
      setError('')
    }
  }, [open, product])

  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const data = {
        title: v.title,
        description: v.description,
        price: Number(v.price),
        currency: v.currency,
        category: v.category,
        affiliateUrl: v.affiliateUrl,
        stock: Number(v.stock) || 0,
        isActive: v.isActive,
        images: v.images,
      }
      const r = product ? await api.updateProduct(product.id, data) : await api.createProduct(data)
      onSaved?.(r.product)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={product ? 'Edit product' : 'New product'}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Title</label>
          <input className="input" required maxLength={120} value={v.title} onChange={set('title')} />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea className="input min-h-20" value={v.description} onChange={set('description')} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="label">Price</label>
            <input className="input" type="number" min="0" step="0.01" required value={v.price} onChange={set('price')} />
          </div>
          <div>
            <label className="label">Currency</label>
            <select className="input" value={v.currency} onChange={set('currency')}>
              {['USD', 'EUR', 'GBP', 'INR'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Category</label>
            <select className="input" value={v.category} onChange={set('category')}>
              <option value="">None</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Stock</label>
            <input className="input" type="number" min="0" value={v.stock} onChange={set('stock')} />
          </div>
        </div>
        <div>
          <label className="label">Buy / affiliate link (optional)</label>
          <input className="input" type="url" placeholder="https://" value={v.affiliateUrl} onChange={set('affiliateUrl')} />
        </div>
        <ImageUploader images={v.images} onChange={(images) => setV((x) => ({ ...x, images }))} max={6} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.isActive} onChange={set('isActive')} /> Visible in shop
        </label>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save product'}</button>
        </div>
      </form>
    </Modal>
  )
}
