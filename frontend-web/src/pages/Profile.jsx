import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useRealtime } from '../context/RealtimeContext'
import { useInfiniteList } from '../hooks/useInfiniteList'
import FollowButton from '../components/FollowButton'
import ImageUploader from '../components/ImageUploader'
import PostCard from '../components/PostCard'
import ProductCard from '../components/ProductCard'
import ProductForm from '../components/ProductForm'
import { Avatar, CATEGORIES, EmptyState, ErrorText, Modal, Spinner } from '../components/ui'
import { timeAgo } from '../lib/time'

function EditProfile({ open, onClose, user, onSaved }) {
  const [v, setV] = useState(user)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (open) setV(user)
  }, [open, user])
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { username, displayName, bio, website, category, role, avatarUrl } = v
      const r = await api.updateMe({ username, displayName, bio, website, category, role, avatarUrl })
      onSaved(r.user)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <form onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-4">
          <Avatar user={v} size={72} />
          <ImageUploader
            images={[]}
            max={1}
            label="Change"
            onChange={(imgs) => imgs[0] && setV((x) => ({ ...x, avatarUrl: imgs[0].url }))}
          />
          {v.avatarUrl && <button type="button" className="text-xs text-stone-500" onClick={() => setV((x) => ({ ...x, avatarUrl: '' }))}>Remove</button>}
        </div>
        <div>
          <label className="label">Display name</label>
          <input className="input" maxLength={60} value={v.displayName} onChange={set('displayName')} />
        </div>
        <div>
          <label className="label">Username</label>
          <input className="input" value={v.username} onChange={set('username')} pattern="[A-Za-z0-9_.]{3,30}" />
        </div>
        <div>
          <label className="label">Bio</label>
          <textarea className="input min-h-20" maxLength={300} value={v.bio} onChange={set('bio')} />
        </div>
        <div>
          <label className="label">Website</label>
          <input className="input" value={v.website} onChange={set('website')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Niche</label>
            <select className="input" value={v.category} onChange={set('category')}>
              <option value="">None</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Account type</label>
            <select className="input" value={v.role} onChange={set('role')}>
              <option value="user">Personal</option>
              <option value="creator">Creator</option>
              <option value="seller">Seller</option>
            </select>
          </div>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}

function FollowList({ username, kind, onClose }) {
  const { items, loading, hasMore, sentinelRef } = useInfiniteList(
    (cursor) => (kind === 'followers' ? api.followers(username, cursor) : api.following(username, cursor)),
    [username, kind],
  )
  return (
    <Modal open onClose={onClose} title={kind === 'followers' ? 'Followers' : 'Following'}>
      <div className="space-y-3">
        {items.map((u) => (
          <div key={u.id} className="flex items-center gap-3">
            <Link to={`/u/${u.username}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar user={u} size={40} showStatus />
              <div className="min-w-0">
                <p className="truncate font-semibold">{u.displayName || u.username}</p>
                <p className="truncate text-xs text-stone-500">@{u.username}</p>
              </div>
            </Link>
            <FollowButton username={u.username} isFollowing={u.isFollowing} small />
          </div>
        ))}
        {loading && <Spinner />}
        {!loading && !items.length && <p className="text-sm text-stone-500">No one yet.</p>}
        {hasMore && <div ref={sentinelRef} className="h-2" />}
      </div>
    </Modal>
  )
}

export default function Profile() {
  const { username } = useParams()
  const { setUser: setMe } = useAuth()
  const { isOnline } = useRealtime()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('posts')
  const [editing, setEditing] = useState(false)
  const [listKind, setListKind] = useState(null)
  const [products, setProducts] = useState([])
  const [productForm, setProductForm] = useState(false)

  useEffect(() => {
    setProfile(null)
    setError('')
    setTab('posts')
    api.getUser(username).then((r) => setProfile(r.user)).catch((e) => setError(e.message))
    api.userProducts(username).then((r) => setProducts(r.items)).catch(() => {})
  }, [username])

  const posts = useInfiniteList((cursor) => api.userPosts(username, cursor), [username])

  if (error) return <EmptyState title="User not found">{error}</EmptyState>
  if (!profile) return <Spinner />

  const message = async () => {
    const r = await api.openConversation(profile.id)
    navigate(`/messages/${r.conversation.id}`)
  }

  const online = isOnline(profile)

  return (
    <div className="mx-auto max-w-3xl">
      <section className="card p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar user={profile} size={104} showStatus />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-black">{profile.displayName || profile.username}</h1>
              {profile.role !== 'user' && (
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold capitalize text-brand-700">{profile.role}</span>
              )}
            </div>
            <p className="text-sm text-stone-500">
              @{profile.username}
              {profile.category && <span className="capitalize"> · {profile.category}</span>}
              {' · '}
              {online ? <span className="text-emerald-600">Online</span> : profile.lastSeenAt ? `Last seen ${timeAgo(profile.lastSeenAt)}` : 'Offline'}
            </p>
            <div className="mt-3 flex gap-5 text-sm">
              <span><b>{profile.postsCount}</b> posts</span>
              <button onClick={() => setListKind('followers')} className="hover:underline"><b>{profile.followersCount}</b> followers</button>
              <button onClick={() => setListKind('following')} className="hover:underline"><b>{profile.followingCount}</b> following</button>
            </div>
          </div>
          <div className="flex gap-2">
            {profile.isMe ? (
              <button className="btn-secondary" onClick={() => setEditing(true)}>Edit profile</button>
            ) : (
              <>
                <FollowButton
                  username={profile.username}
                  isFollowing={profile.isFollowing}
                  onChange={(r) => setProfile((p) => ({ ...p, isFollowing: r.isFollowing, followersCount: r.followersCount }))}
                />
                <button className="btn-secondary" onClick={message}>Message</button>
              </>
            )}
          </div>
        </div>
        {profile.bio && <p className="mt-4 whitespace-pre-wrap text-[15px]">{profile.bio}</p>}
        {profile.website && (
          <a className="mt-1 block text-sm font-semibold text-brand-700" href={/^https?:/.test(profile.website) ? profile.website : `https://${profile.website}`} target="_blank" rel="noreferrer">
            {profile.website}
          </a>
        )}
        {profile.followsYou && <p className="mt-2 text-xs text-stone-500">Follows you</p>}
      </section>

      <div className="my-4 flex border-b border-stone-200">
        {['posts', 'shop'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 border-b-2 py-3 text-sm font-semibold capitalize ${tab === t ? 'border-brand-600' : 'border-transparent text-stone-500'}`}
          >
            {t === 'shop' ? `Shop (${products.length})` : 'Posts'}
          </button>
        ))}
      </div>

      {tab === 'posts' ? (
        <div className="mx-auto max-w-xl space-y-4">
          {posts.items.map((p) => (
            <PostCard key={p.id} post={p} onDeleted={(id) => posts.setItems((x) => x.filter((y) => y.id !== id))} />
          ))}
          {posts.loading && <Spinner />}
          {!posts.loading && !posts.items.length && <EmptyState title="No posts yet" />}
          {posts.hasMore && <div ref={posts.sentinelRef} className="h-4" />}
        </div>
      ) : (
        <div>
          {profile.isMe && (
            <button className="btn-primary mb-4" onClick={() => setProductForm(true)}>+ Add product</button>
          )}
          {products.length ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {products.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <EmptyState title="No products yet">{profile.isMe ? 'Add products to open your shop.' : 'This creator has no shop items.'}</EmptyState>
          )}
        </div>
      )}

      <EditProfile
        open={editing}
        onClose={() => setEditing(false)}
        user={profile}
        onSaved={(u) => {
          setMe((m) => ({ ...m, ...u }))
          setProfile((p) => ({ ...p, ...u }))
          if (u.username !== username) navigate(`/u/${u.username}`, { replace: true })
        }}
      />
      {listKind && <FollowList username={profile.username} kind={listKind} onClose={() => setListKind(null)} />}
      <ProductForm open={productForm} onClose={() => setProductForm(false)} onSaved={(p) => setProducts((x) => [p, ...x])} />
    </div>
  )
}
