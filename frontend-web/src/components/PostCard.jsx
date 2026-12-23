import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, mediaUrl } from '../lib/api'
import { timeAgo } from '../lib/time'
import { useAuth } from '../context/AuthContext'
import { BookmarkIcon, CommentIcon, DotsIcon, HeartIcon } from './Icons'
import { Avatar, UserLink } from './ui'
import PostComposer from './PostComposer'
import ProductCard from './ProductCard'

function renderText(text) {
  return text.split(/(#[\p{L}\p{N}_]+)/u).map((part, i) =>
    part.startsWith('#') ? (
      <Link key={i} to={`/explore?tag=${part.slice(1).toLowerCase()}`} className="text-brand-700 hover:underline">
        {part}
      </Link>
    ) : (
      part
    ),
  )
}

export default function PostCard({ post: initial, onDeleted, onUpdated, linkToDetail = true }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [post, setPost] = useState(initial)
  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [imgIndex, setImgIndex] = useState(0)
  const isMine = user && post.author?.id === user.id

  const requireLogin = () => {
    if (!user) navigate('/login')
    return !user
  }

  const toggleLike = async () => {
    if (requireLogin()) return
    const liked = !post.liked
    setPost((p) => ({ ...p, liked, likesCount: p.likesCount + (liked ? 1 : -1) }))
    try {
      const r = liked ? await api.like(post.id) : await api.unlike(post.id)
      setPost((p) => ({ ...p, liked: r.liked, likesCount: r.likesCount }))
    } catch {
      setPost((p) => ({ ...p, liked: !liked, likesCount: p.likesCount + (liked ? -1 : 1) }))
    }
  }

  const toggleSave = async () => {
    if (requireLogin()) return
    const saved = !post.saved
    setPost((p) => ({ ...p, saved }))
    try {
      await (saved ? api.save(post.id) : api.unsave(post.id))
    } catch {
      setPost((p) => ({ ...p, saved: !saved }))
    }
  }

  const remove = async () => {
    if (!confirm('Delete this post?')) return
    await api.deletePost(post.id)
    onDeleted?.(post.id)
  }

  return (
    <article className="card overflow-hidden" data-testid="post-card">
      <header className="flex items-center gap-3 p-4">
        <Link to={`/u/${post.author.username}`}>
          <Avatar user={post.author} size={40} showStatus />
        </Link>
        <div className="min-w-0 flex-1">
          <UserLink user={post.author} />
          <p className="text-xs text-stone-500">
            @{post.author.username} · {timeAgo(post.createdAt)}
            {post.updatedAt !== post.createdAt && ' · edited'}
            {post.category && <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 capitalize">{post.category}</span>}
          </p>
        </div>
        {isMine && (
          <div className="relative">
            <button className="btn-ghost px-2" onClick={() => setMenu((m) => !m)} aria-label="Post options">
              <DotsIcon className="h-5 w-5" />
            </button>
            {menu && (
              <div className="absolute right-0 z-10 mt-1 w-32 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg" onMouseLeave={() => setMenu(false)}>
                <button className="block w-full px-4 py-2 text-left text-sm hover:bg-stone-50" onClick={() => { setMenu(false); setEditing(true) }}>
                  Edit
                </button>
                <button className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-stone-50" onClick={remove}>
                  Delete
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {post.text && <p className="whitespace-pre-wrap px-4 pb-3 text-[15px] leading-relaxed">{renderText(post.text)}</p>}

      {post.images.length > 0 && (
        <div className="relative bg-stone-100">
          <img
            src={mediaUrl(post.images[imgIndex]?.url)}
            alt=""
            className="max-h-[560px] w-full cursor-pointer object-cover"
            onDoubleClick={() => !post.liked && toggleLike()}
            onClick={() => linkToDetail && navigate(`/p/${post.id}`)}
          />
          {post.images.length > 1 && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
              {post.images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setImgIndex(i)}
                  className={`h-2 w-2 rounded-full ${i === imgIndex ? 'bg-white' : 'bg-white/50'}`}
                  aria-label={`Image ${i + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {post.products?.length > 0 && (
        <div className="space-y-2 px-4 pt-3">
          {post.products.map((p) => (
            <ProductCard key={p.id} product={p} compact />
          ))}
        </div>
      )}

      <footer className="flex items-center gap-1 px-2 py-2">
        <button onClick={toggleLike} className={`btn-ghost px-3 ${post.liked ? 'text-brand-600' : ''}`} aria-label="Like">
          <HeartIcon filled={post.liked} className="h-5 w-5" />
          <span>{post.likesCount}</span>
        </button>
        <Link to={`/p/${post.id}`} className="btn-ghost px-3" aria-label="Comments">
          <CommentIcon className="h-5 w-5" />
          <span>{post.commentsCount}</span>
        </Link>
        <button onClick={toggleSave} className={`btn-ghost ml-auto px-3 ${post.saved ? 'text-stone-900' : ''}`} aria-label="Save">
          <BookmarkIcon filled={post.saved} className="h-5 w-5" />
          <span className="text-xs">{post.saved ? 'Saved' : 'Save'}</span>
        </button>
      </footer>

      <PostComposer
        open={editing}
        onClose={() => setEditing(false)}
        post={post}
        onSaved={(p) => {
          setPost(p)
          onUpdated?.(p)
        }}
      />
    </article>
  )
}
