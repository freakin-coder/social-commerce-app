import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { timeAgo } from '../lib/time'
import { useAuth } from '../context/AuthContext'
import PostCard from '../components/PostCard'
import { Avatar, ErrorText, Spinner } from '../components/ui'
import { BackIcon } from '../components/Icons'

export default function PostDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [post, setPost] = useState(null)
  const [comments, setComments] = useState([])
  const [cursor, setCursor] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setPost(null)
    api.getPost(id).then((r) => setPost(r.post)).catch((e) => setError(e.message))
    api.comments(id).then((r) => {
      setComments(r.items)
      setCursor(r.nextCursor)
    })
  }, [id])

  const loadMore = async () => {
    const r = await api.comments(id, cursor)
    setComments((c) => [...c, ...r.items])
    setCursor(r.nextCursor)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!text.trim()) return
    try {
      const r = await api.addComment(id, text)
      setComments((c) => [...c, r.comment])
      setPost((p) => ({ ...p, commentsCount: p.commentsCount + 1 }))
      setText('')
    } catch (err) {
      setError(err.message)
    }
  }

  const remove = async (commentId) => {
    await api.deleteComment(id, commentId)
    setComments((c) => c.filter((x) => x.id !== commentId))
  }

  if (error && !post) return <ErrorText>{error}</ErrorText>
  if (!post) return <Spinner />

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <button className="btn-ghost -ml-3" onClick={() => navigate(-1)}>
        <BackIcon className="h-5 w-5" /> Back
      </button>
      <PostCard key={post.id + post.commentsCount} post={post} linkToDetail={false} onDeleted={() => navigate('/')} />
      <section className="card p-4">
        <h2 className="mb-3 font-bold">Comments</h2>
        <div className="space-y-4">
          {comments.map((c) => (
            <div key={c.id} className="flex gap-3" data-testid="comment">
              <Link to={`/u/${c.author.username}`}><Avatar user={c.author} size={32} /></Link>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <Link to={`/u/${c.author.username}`} className="font-semibold">{c.author.username}</Link>{' '}
                  <span className="text-stone-800">{c.text}</span>
                </p>
                <p className="text-xs text-stone-400">
                  {timeAgo(c.createdAt)}
                  {(c.author.id === user.id || post.author.id === user.id) && (
                    <button className="ml-3 hover:text-red-600" onClick={() => remove(c.id)}>Delete</button>
                  )}
                </p>
              </div>
            </div>
          ))}
          {!comments.length && <p className="text-sm text-stone-500">No comments yet. Start the conversation!</p>}
          {cursor && <button className="text-sm font-semibold text-brand-700" onClick={loadMore}>Load more comments</button>}
        </div>
        <form onSubmit={submit} className="mt-4 flex gap-2 border-t border-stone-100 pt-4">
          <Avatar user={user} size={36} />
          <input className="input" placeholder="Add a comment…" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
          <button className="btn-primary" disabled={!text.trim()}>Post</button>
        </form>
        <ErrorText>{post && error}</ErrorText>
      </section>
    </div>
  )
}
