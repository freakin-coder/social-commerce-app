import { Link } from 'react-router-dom'
import { mediaUrl } from '../lib/api'
import { formatPrice } from '../lib/time'
import { BagIcon } from './Icons'

export default function ProductCard({ product, compact = false }) {
  const img = product.images?.[0]?.url
  if (compact) {
    return (
      <Link to={`/products/${product.id}`} className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 p-2 hover:bg-stone-100">
        {img ? (
          <img src={mediaUrl(img)} alt="" className="h-12 w-12 rounded-lg object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <BagIcon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{product.title}</p>
          <p className="text-sm text-brand-700">{formatPrice(product.price, product.currency)}</p>
        </div>
        <span className="btn-secondary px-3 py-1 text-xs">Shop</span>
      </Link>
    )
  }
  return (
    <Link to={`/products/${product.id}`} className="card group overflow-hidden">
      <div className="aspect-square bg-stone-100">
        {img ? (
          <img src={mediaUrl(img)} alt={product.title} className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center text-stone-400">
            <BagIcon className="h-10 w-10" />
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="truncate font-semibold">{product.title}</p>
        <p className="text-sm text-brand-700">{formatPrice(product.price, product.currency)}</p>
        {product.seller?.username && <p className="mt-1 truncate text-xs text-stone-500">by @{product.seller.username}</p>}
        {!product.isActive && <p className="mt-1 text-xs font-semibold text-amber-600">Hidden</p>}
      </div>
    </Link>
  )
}
