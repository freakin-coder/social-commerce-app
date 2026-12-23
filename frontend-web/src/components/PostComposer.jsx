import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import ImageUploader from './ImageUploader'
import { CATEGORIES, ErrorText, Modal } from './ui'

// Create or edit a post. Pass `post` to edit.
export default function PostComposer({ open, onClose, post, onSaved }) {
  const { user } = useAuth()
  const [text, setText] = useState('')
  const [images, setImages] = useState([])
  const [category, setCategory] = useState('')
  const [products, setProducts] = useState([])
  const [myProducts, setMyProducts] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setText(post?.text || '')
    setImages(post?.images || [])
    setCategory(post?.category || user?.category || '')
    setProducts((post?.products || []).map((p) => p.id))
    setError('')
    api.userProducts(user.username).then((r) => setMyProducts(r.items)).catch(() => {})
  }, [open, post, user])

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const data = { text, images, category, products }
      const res = post ? await api.updatePost(post.id, data) : await api.createPost(data)
      onSaved?.(res.post)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={post ? 'Edit post' : 'Create post'}>
      <form onSubmit={submit} className="space-y-4">
        <textarea
          className="input min-h-28 resize-y"
          placeholder="Share a look, workout, recipe or product… use #hashtags"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          autoFocus
        />
        <ImageUploader images={images} onChange={setImages} />
        <div>
          <label className="label">Category</label>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">None</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c[0].toUpperCase() + c.slice(1)}
              </option>
            ))}
          </select>
        </div>
        {myProducts.length > 0 && (
          <div>
            <label className="label">Tag your products</label>
            <div className="flex flex-wrap gap-2">
              {myProducts.map((p) => {
                const on = products.includes(p.id)
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => setProducts(on ? products.filter((x) => x !== p.id) : [...products, p.id])}
                    className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-stone-300 text-stone-600'}`}
                  >
                    {p.title}
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={saving || (!text.trim() && !images.length)}>
            {saving ? 'Saving…' : post ? 'Save changes' : 'Post'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
