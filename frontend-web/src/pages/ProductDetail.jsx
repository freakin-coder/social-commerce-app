import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, mediaUrl } from '../lib/api'
import { formatPrice } from '../lib/time'
import { useAuth } from '../context/AuthContext'
import ProductForm from '../components/ProductForm'
import { Avatar, EmptyState, Spinner } from '../components/ui'
import { BackIcon, BagIcon } from '../components/Icons'

export default function ProductDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [error, setError] = useState('')
  const [img, setImg] = useState(0)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    api.getProduct(id).then((r) => setProduct(r.product)).catch((e) => setError(e.message))
  }, [id])

  if (error) return <EmptyState title="Product not found">{error}</EmptyState>
  if (!product) return <Spinner />
  const isMine = product.seller.id === user.id

  const chat = async () => {
    const r = await api.openConversation(product.seller.id)
    navigate(`/messages/${r.conversation.id}`)
  }
  const remove = async () => {
    if (!confirm('Delete this product?')) return
    await api.deleteProduct(product.id)
    navigate(`/u/${user.username}`)
  }

  return (
    <div className="mx-auto max-w-4xl">
      <button className="btn-ghost -ml-3 mb-3" onClick={() => navigate(-1)}><BackIcon className="h-5 w-5" /> Back</button>
      <div className="card grid gap-6 p-5 md:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-xl bg-stone-100">
            {product.images[img] ? (
              <img src={mediaUrl(product.images[img].url)} alt={product.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-stone-300"><BagIcon className="h-16 w-16" /></div>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="mt-2 flex gap-2">
              {product.images.map((im, i) => (
                <img key={i} src={mediaUrl(im.url)} alt="" onClick={() => setImg(i)} className={`h-16 w-16 cursor-pointer rounded-lg object-cover ${i === img ? 'ring-2 ring-brand-600' : ''}`} />
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col">
          {product.category && <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{product.category}</p>}
          <h1 className="mt-1 text-2xl font-black">{product.title}</h1>
          <p className="mt-2 text-2xl font-bold">{formatPrice(product.price, product.currency)}</p>
          <p className="mt-1 text-sm text-stone-500">{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</p>
          <p className="mt-4 whitespace-pre-wrap text-[15px] text-stone-700">{product.description || 'No description.'}</p>
          <Link to={`/u/${product.seller.username}`} className="mt-6 flex items-center gap-3 rounded-xl bg-stone-50 p-3">
            <Avatar user={product.seller} size={40} showStatus />
            <div>
              <p className="text-sm font-semibold">{product.seller.displayName || product.seller.username}</p>
              <p className="text-xs text-stone-500">View shop</p>
            </div>
          </Link>
          <div className="mt-auto flex flex-wrap gap-2 pt-6">
            {isMine ? (
              <>
                <button className="btn-primary" onClick={() => setEditing(true)}>Edit</button>
                <button className="btn-secondary text-red-600" onClick={remove}>Delete</button>
              </>
            ) : (
              <>
                {product.affiliateUrl && (
                  <a className="btn-primary" href={product.affiliateUrl} target="_blank" rel="noreferrer">Buy now</a>
                )}
                <button className="btn-secondary" onClick={chat}>Chat with seller</button>
              </>
            )}
          </div>
        </div>
      </div>
      <ProductForm open={editing} onClose={() => setEditing(false)} product={product} onSaved={setProduct} />
    </div>
  )
}
