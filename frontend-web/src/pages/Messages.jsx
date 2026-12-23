import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { clockTime, timeAgo } from '../lib/time'
import { useAuth } from '../context/AuthContext'
import { useRealtime } from '../context/RealtimeContext'
import { Avatar, EmptyState, Spinner } from '../components/ui'
import { BackIcon, SendIcon } from '../components/Icons'

function ConversationList({ conversations, activeId, typingIn }) {
  const { user } = useAuth()
  if (!conversations) return <Spinner />
  if (!conversations.length)
    return <p className="p-4 text-sm text-stone-500">No conversations yet. Open someone's profile and tap “Message”.</p>
  return (
    <ul className="divide-y divide-stone-100">
      {conversations.map((c) => (
        <li key={c.id}>
          <Link to={`/messages/${c.id}`} className={`flex items-center gap-3 p-3 hover:bg-stone-50 ${c.id === activeId ? 'bg-stone-100' : ''}`}>
            <Avatar user={c.otherUser} size={48} showStatus />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className={`truncate ${c.unreadCount ? 'font-bold' : 'font-semibold'}`}>{c.otherUser?.displayName || c.otherUser?.username}</p>
                {c.lastMessage && <span className="shrink-0 text-xs text-stone-400">{timeAgo(c.lastMessage.createdAt)}</span>}
              </div>
              <p className={`truncate text-sm ${c.unreadCount ? 'font-semibold text-stone-900' : 'text-stone-500'}`}>
                {typingIn[c.id] ? <span className="italic text-brand-600">typing…</span> : (
                  <>{c.lastMessage?.sender === user.id && 'You: '}{c.lastMessage?.text}</>
                )}
              </p>
            </div>
            {c.unreadCount > 0 && <span className="rounded-full bg-brand-600 px-2 text-xs font-bold leading-5 text-white">{c.unreadCount}</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Thread({ conversationId, onRead, typing }) {
  const { user } = useAuth()
  const { socket, isOnline, refreshCounts } = useRealtime()
  const navigate = useNavigate()
  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [cursor, setCursor] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const typingTimer = useRef(null)
  const isTypingRef = useRef(false)

  const markRead = useCallback(() => {
    api.markRead(conversationId).then(() => {
      onRead(conversationId)
      refreshCounts()
    }).catch(() => {})
  }, [conversationId, onRead, refreshCounts])

  useEffect(() => {
    setConversation(null)
    setMessages([])
    setError('')
    api.getConversation(conversationId).then((r) => setConversation(r.conversation)).catch((e) => setError(e.message))
    api.messages(conversationId).then((r) => {
      setMessages(r.items.reverse())
      setCursor(r.nextCursor)
      setTimeout(() => bottomRef.current?.scrollIntoView(), 0)
    })
    markRead()
  }, [conversationId, markRead])

  useEffect(() => {
    if (!socket) return
    const onNew = ({ message }) => {
      if (message.conversation !== conversationId) return
      setMessages((m) => (m.some((x) => x.id === message.id) ? m : [...m, message]))
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 0)
      if (message.sender !== user.id) markRead()
    }
    const onRead = ({ conversationId: cid, readAt }) => {
      if (cid !== conversationId) return
      setMessages((m) => m.map((x) => (x.sender === user.id && !x.readAt ? { ...x, readAt } : x)))
    }
    socket.on('message:new', onNew)
    socket.on('message:read', onRead)
    return () => {
      socket.off('message:new', onNew)
      socket.off('message:read', onRead)
    }
  }, [socket, conversationId, user.id, markRead])

  const loadEarlier = async () => {
    const r = await api.messages(conversationId, cursor)
    setMessages((m) => [...r.items.reverse(), ...m])
    setCursor(r.nextCursor)
  }

  const stopTyping = () => {
    if (isTypingRef.current) socket?.emit('typing:stop', { conversationId })
    isTypingRef.current = false
    clearTimeout(typingTimer.current)
  }

  const onChange = (e) => {
    setText(e.target.value)
    if (!socket) return
    if (!isTypingRef.current) {
      isTypingRef.current = true
      socket.emit('typing:start', { conversationId })
    }
    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(stopTyping, 2000)
  }

  const send = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setText('')
    stopTyping()
    setError('')
    try {
      if (socket?.connected) {
        const ack = await socket.timeout(8000).emitWithAck('message:send', { conversationId, text: body })
        if (!ack.ok) throw new Error(ack.error)
      } else {
        const { message } = await api.sendMessage(conversationId, body)
        setMessages((m) => (m.some((x) => x.id === message.id) ? m : [...m, message]))
      }
    } catch (err) {
      setError(err.message)
      setText(body)
    }
  }

  if (error && !conversation) return <EmptyState title="Conversation not found">{error}</EmptyState>
  if (!conversation) return <Spinner />
  const other = conversation.otherUser
  const lastMine = [...messages].reverse().find((m) => m.sender === user.id)

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-stone-200 p-3">
        <button className="btn-ghost px-2 md:hidden" onClick={() => navigate('/messages')}><BackIcon className="h-5 w-5" /></button>
        <Link to={`/u/${other.username}`} className="flex items-center gap-3">
          <Avatar user={other} size={40} showStatus />
          <div>
            <p className="font-semibold">{other.displayName || other.username}</p>
            <p className="text-xs text-stone-500" data-testid="presence">
              {typing ? <span className="text-brand-600">typing…</span> : isOnline(other) ? 'Online' : 'Offline'}
            </p>
          </div>
        </Link>
      </header>
      <div className="flex-1 space-y-1 overflow-y-auto p-4">
        {cursor && (
          <div className="text-center"><button className="text-xs font-semibold text-brand-700" onClick={loadEarlier}>Load earlier messages</button></div>
        )}
        {messages.map((m, i) => {
          const mine = m.sender === user.id
          const prev = messages[i - 1]
          const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString()
          return (
            <div key={m.id}>
              {newDay && <p className="py-2 text-center text-xs text-stone-400">{new Date(m.createdAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</p>}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`} data-testid="message">
                <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-[15px] ${mine ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-stone-100 text-stone-900'}`}>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <p className={`mt-0.5 text-right text-[10px] ${mine ? 'text-white/70' : 'text-stone-400'}`}>{clockTime(m.createdAt)}</p>
                </div>
              </div>
              {mine && m.id === lastMine?.id && m.readAt && <p className="pr-1 text-right text-[11px] text-stone-400">Seen</p>}
            </div>
          )
        })}
        {typing && (
          <div className="flex"><div className="rounded-2xl bg-stone-100 px-4 py-2 text-stone-500"><span className="animate-pulse">• • •</span></div></div>
        )}
        <div ref={bottomRef} />
      </div>
      {error && <p className="px-4 text-xs text-red-600">{error}</p>}
      <form onSubmit={send} className="flex gap-2 border-t border-stone-200 p-3">
        <input className="input rounded-full" placeholder="Message…" value={text} onChange={onChange} onBlur={stopTyping} maxLength={4000} />
        <button className="btn-primary px-3" disabled={!text.trim()} aria-label="Send"><SendIcon className="h-5 w-5" /></button>
      </form>
    </div>
  )
}

export default function Messages() {
  const { conversationId } = useParams()
  const { socket } = useRealtime()
  const [conversations, setConversations] = useState(null)
  const [typingIn, setTypingIn] = useState({})

  useEffect(() => {
    api.conversations().then((r) => setConversations(r.items))
  }, [])

  useEffect(() => {
    if (!socket) return
    const onNew = ({ conversation }) =>
      setConversations((list) => [conversation, ...(list || []).filter((c) => c.id !== conversation.id)])
    const onTyping = ({ conversationId: cid, isTyping }) => setTypingIn((t) => ({ ...t, [cid]: isTyping }))
    socket.on('message:new', onNew)
    socket.on('typing', onTyping)
    return () => {
      socket.off('message:new', onNew)
      socket.off('typing', onTyping)
    }
  }, [socket])

  const onRead = useCallback(
    (cid) => setConversations((list) => list?.map((c) => (c.id === cid ? { ...c, unreadCount: 0 } : c))),
    [],
  )

  return (
    <div className="card -mx-4 flex h-[calc(100vh-10.5rem)] overflow-hidden md:mx-0 md:h-[calc(100vh-2rem)]">
      <aside className={`w-full shrink-0 overflow-y-auto border-r border-stone-200 md:block md:w-80 ${conversationId ? 'hidden' : ''}`}>
        <h1 className="border-b border-stone-200 p-4 text-xl font-black">Messages</h1>
        <ConversationList conversations={conversations} activeId={conversationId} typingIn={typingIn} />
      </aside>
      <section className={`min-w-0 flex-1 ${conversationId ? '' : 'hidden md:block'}`}>
        {conversationId ? (
          <Thread key={conversationId} conversationId={conversationId} onRead={onRead} typing={Boolean(typingIn[conversationId])} />
        ) : (
          <div className="flex h-full items-center justify-center p-8 text-center text-stone-500">Select a conversation to start chatting.</div>
        )}
      </section>
    </div>
  )
}
