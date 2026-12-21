import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import ProductCard from '../components/ProductCard'
import { SparklesIcon, SendIcon, ChatIcon, PlusIcon, TrashIcon, ChartIcon } from '../components/Icons'
import { Spinner, ErrorText } from '../components/ui'

const SUGGESTIONS = [
  'I have oily skin and acne — what should I use?',
  'Best sunscreen for sensitive skin',
  'My skin looks dull, how do I get glow?',
  'Recommend a moisturizer for dry skin',
]

const greeting = (name) => ({
  role: 'assistant',
  content: `Hi ${name}! I'm your beauty advisor. Tell me your skin type and what you're looking for — cleanser, serum, sunscreen — and I'll recommend products from the shop.`,
  products: [],
})

// Minimal **bold** markdown rendering for advisor replies.
function RichText({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
  )
}

const toUiMessage = (m) => ({ role: m.role, content: m.content, products: m.products || [] })

export default function Advisor() {
  const { user } = useAuth()
  const [messages, setMessages] = useState([greeting(user?.displayName?.split(' ')[0] || 'there')])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  const [threadId, setThreadId] = useState(null)
  const [threads, setThreads] = useState([])
  const [showHistory, setShowHistory] = useState(false)
  const [showInsights, setShowInsights] = useState(false)
  const [insights, setInsights] = useState(null)
  const [loadingThread, setLoadingThread] = useState(false)
  const bottomRef = useRef(null)

  const refreshThreads = () => api.advisorThreads().then((d) => setThreads(d.threads || [])).catch(() => {})

  useEffect(() => {
    api.advisorStatus().then((d) => setStatus(d.advisor)).catch(() => setStatus({ reachable: false }))
    refreshThreads()
  }, [])

  // Restore the most recent conversation, if any.
  useEffect(() => {
    if (threads.length && !threadId && !loadingThread) {
      const latest = threads[0]
      api.advisorThread(latest.id)
        .then((d) => {
          const msgs = (d.thread?.messages || []).map(toUiMessage)
          setMessages(msgs.length ? msgs : [greeting(user?.displayName?.split(' ')[0] || 'there')])
          setThreadId(latest.id)
        })
        .catch(() => {})
    }
  }, [threads]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  async function send(text) {
    const message = (text ?? input).trim()
    if (!message || busy) return
    setInput('')
    setError('')
    setMessages((ms) => [...ms, { role: 'user', content: message, products: [] }])
    setBusy(true)
    try {
      const res = await api.advisorChat(message, threadId)
      setThreadId(res.threadId)
      setMessages((ms) => [...ms, { role: 'assistant', content: res.reply, products: res.products || [] }])
      refreshThreads()
    } catch (e) {
      setError(e.message || 'Advisor is unavailable right now')
      setMessages((ms) => ms.slice(0, -1))
      setInput(message)
    } finally {
      setBusy(false)
    }
  }

  function newChat() {
    setThreadId(null)
    setMessages([greeting(user?.displayName?.split(' ')[0] || 'there')])
    setShowHistory(false)
  }

  async function openThread(id) {
    setLoadingThread(true)
    setShowHistory(false)
    try {
      const d = await api.advisorThread(id)
      const msgs = (d.thread?.messages || []).map(toUiMessage)
      setMessages(msgs.length ? msgs : [greeting(user?.displayName?.split(' ')[0] || 'there')])
      setThreadId(id)
    } catch {
      setError('Could not load that conversation')
    } finally {
      setLoadingThread(false)
    }
  }

  async function deleteThread(id, e) {
    e.stopPropagation()
    await api.advisorDeleteThread(id).catch(() => {})
    if (id === threadId) newChat()
    refreshThreads()
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-2xl flex-col md:h-[calc(100vh-4rem)]">
      <div className="relative mb-3 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-purple-500 text-white">
          <SparklesIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">Beauty Advisor</h1>
          <p className="truncate text-xs text-stone-500">
            {status === null ? 'Checking AI status…' : status?.reachable ? `Powered by ${status.model} (${status.domain || 'beauty'}, local)` : status?.enabled ? 'AI offline — showing catalog matches only' : 'Advisor disabled'}
          </p>
        </div>
        <button className="btn-ghost px-2" title="New chat" onClick={newChat}>
          <PlusIcon className="h-5 w-5" />
        </button>
        <button
          className="btn-ghost px-2"
          title="Advisor insights"
          onClick={() => {
            setShowInsights((s) => !s)
            if (!insights) api.advisorAnalytics().then(setInsights).catch(() => setInsights({ error: true }))
          }}
        >
          <ChartIcon className="h-5 w-5" />
        </button>
        <button className="btn-ghost relative px-2" title="Chat history" onClick={() => setShowHistory((s) => !s)}>
          <ChatIcon className="h-5 w-5" />
          {threads.length > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-brand-600 px-1 text-center text-[10px] font-bold text-white">{threads.length}</span>}
        </button>
      </div>

      {showInsights && (
        <div className="card mb-3 p-4 text-sm">
          {!insights && <Spinner className="py-2" />}
          {insights?.error && <p className="text-stone-500">Insights unavailable</p>}
          {insights && !insights.error && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 font-semibold">Usage ({insights.domain || 'beauty'} pack)</p>
                <p className="text-stone-600">{insights.threads} conversations · {insights.messages} messages</p>
                <p className="mt-2 font-semibold">Top customer queries</p>
                <ul className="mt-1 space-y-1 text-stone-600">
                  {(insights.topQueries || []).slice(0, 5).map((q) => (
                    <li key={q.query} className="flex justify-between gap-2"><span className="truncate">{q.query}</span><span className="shrink-0 text-stone-400">×{q.count}</span></li>
                  ))}
                  {!insights.topQueries?.length && <li className="text-stone-400">No queries yet</li>}
                </ul>
              </div>
              <div>
                <p className="mb-2 font-semibold">Most recommended products</p>
                <ul className="mt-1 space-y-1 text-stone-600">
                  {(insights.topProducts || []).slice(0, 5).map((p) => (
                    <li key={p.title} className="flex justify-between gap-2"><span className="truncate">{p.title}</span><span className="shrink-0 text-stone-400">×{p.count}</span></li>
                  ))}
                  {!insights.topProducts?.length && <li className="text-stone-400">No recommendations yet</li>}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {showHistory && (
        <div className="card absolute right-0 top-full z-20 max-h-80 w-72 overflow-y-auto p-2 shadow-lg">
          {threads.length === 0 && <p className="p-3 text-sm text-stone-500">No past conversations</p>}
          {threads.map((t) => (
            <button
              key={t.id}
              onClick={() => openThread(t.id)}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-stone-100 ${t.id === threadId ? 'bg-brand-50 font-semibold' : ''}`}
            >
              <span className="min-w-0 flex-1 truncate">{t.title || 'Conversation'}</span>
              <span
                role="button"
                tabIndex={0}
                className="p-1 text-stone-400 hover:text-red-500"
                onClick={(e) => deleteThread(t.id, e)}
                onKeyDown={(e) => e.key === 'Enter' && deleteThread(t.id, e)}
                aria-label="Delete conversation"
              >
                <TrashIcon className="h-4 w-4" />
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="card flex-1 space-y-4 overflow-y-auto p-4">
        {loadingThread && <Spinner />}
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex gap-3'}>
            {m.role === 'assistant' && (
              <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                <SparklesIcon className="h-4 w-4" />
              </span>
            )}
            <div className={`max-w-[85%] ${m.role === 'user' ? '' : 'space-y-2'}`}>
              <div
                className={`rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${
                  m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-900'
                }`}
              >
                {m.role === 'assistant' ? <RichText text={m.content} /> : m.content}
              </div>
              {m.products?.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {m.products.map((p) => (
                    <ProductCard key={p.id} product={p} compact />
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex gap-3">
            <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
              <SparklesIcon className="h-4 w-4" />
            </span>
            <div className="rounded-2xl bg-stone-100 px-4 py-3">
              <Spinner className="py-0" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {messages.length <= 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="btn-secondary px-3 py-1.5 text-xs" onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <input
          className="input flex-1"
          placeholder="e.g. I have combination skin, oily T-zone…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
        />
        <button className="btn-primary px-4" disabled={busy || !input.trim()} aria-label="Send">
          <SendIcon className="h-5 w-5" />
        </button>
      </form>
    </div>
  )
}
