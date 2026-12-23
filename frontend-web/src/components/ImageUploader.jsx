import { useRef, useState } from 'react'
import { api, mediaUrl } from '../lib/api'
import { ImageIcon, XIcon } from './Icons'

// Uploads picked images immediately and reports [{url, publicId}] through onChange.
export default function ImageUploader({ images, onChange, max = 4, label = 'Add photos' }) {
  const inputRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const pick = async (e) => {
    const files = [...e.target.files].slice(0, max - images.length)
    e.target.value = ''
    if (!files.length) return
    setUploading(true)
    setError('')
    try {
      const res = await api.upload(files)
      onChange([...images, ...res.items])
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {images.map((img, i) => (
          <div key={img.url + i} className="relative h-20 w-20 overflow-hidden rounded-xl bg-stone-100">
            <img src={mediaUrl(img.url)} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(images.filter((_, j) => j !== i))}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
              aria-label="Remove image"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {images.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-300 text-xs text-stone-500 hover:border-brand-500 hover:text-brand-600"
          >
            <ImageIcon className="h-5 w-5" />
            {uploading ? 'Uploading…' : label}
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif" multiple={max > 1} hidden onChange={pick} />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
