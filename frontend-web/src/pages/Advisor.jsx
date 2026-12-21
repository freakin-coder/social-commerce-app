import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import ProductCard from '../components/ProductCard'
import { SparklesIcon, SendIcon } from '../components/Icons'
import { Spinner, ErrorText } from '../components/ui'

const SUGGESTIONS = [
  'I have oily skin and acne — what should I use?',
  'Best sunscreen for sensitive skin',
  'My skin looks dull, how do I get glow?',
  'Recommend a moisturizer for dry skin',
]

// Minimal **bold** markdown rendering for advisor replies.
function RichText({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
  )
}

export default function Advisor() {
  const { user } = useAuth()
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hi ${user?.displayName?.split(' ')[0] || 'there'}! I'm your beauty advisor. Tell me your skin type and what you're looking for — cleanser, serum, sunscreen — and I'll recommend products from the shop.`,
      products: [],
    },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)

  useEffect(() => {
    api.advisorStatus().then((d) => setStatus(d.advisor)).catch(() => setStatus({ reachable: false }))
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  async function send(text) {
    const message = (text ?? input).trim()
    if (!message || busy) return
    setInput('')
    setError('')
    const history = messages.slice(1).map(({ role, content }) => ({ role, content })).slice(-10)
    setMessages((ms) => [...ms, { role: 'user', content: message, products: [] }])
    setBusy(true)
    try {
      const res = await api.advisorChat(message, history)
      setMessages((ms) => [...ms, { role: 'assistant', content: res.reply, products: res.products || [], llm: res.llm }])
    } catch (e) {
      setError(e.message || 'Advisor is unavailable right now')
      setMessages((ms) => ms.slice(0, -1))
      setInput(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] max-w-2xl flex-col md:h-[calc(100vh-4rem)]">
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-purple-500 text-white">
          <SparklesIcon className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-lg font-bold">Beauty Advisor</h1>
          <p className="text-xs text-stone-500">
            {status === null ? 'Checking AI status…' : status?.reachable ? `Powered by ${status.model} (local)` : status?.enabled ? 'AI offline — showing catalog matches only' : 'Advisor disabled'}
          </p>
        </div>
      </div>

      <div className="card flex-1 space-y-4 overflow-y-auto p-4">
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
