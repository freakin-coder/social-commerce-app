import { Stack, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native'
import { Avatar, Button, colors, ErrorText, Spinner, styles } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useRealtime } from '../../context/RealtimeContext'
import { api } from '../../lib/api'
import { clockTime, timeAgo } from '../../lib/time'

export default function ChatThread() {
  const { id } = useLocalSearchParams()
  const { user } = useAuth()
  const { socket, isOnline, refreshCounts } = useRealtime()
  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([]) // newest first (inverted list)
  const [cursor, setCursor] = useState(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [error, setError] = useState('')
  const typingTimer = useRef(null)
  const isTyping = useRef(false)

  const markRead = useCallback(() => {
    if (socket?.connected) socket.emit('message:read', { conversationId: id }, () => refreshCounts())
    else api.markRead(id).then(refreshCounts).catch(() => {})
  }, [socket, id, refreshCounts])

  useEffect(() => {
    Promise.all([api.getConversation(id), api.messages(id)])
      .then(([c, m]) => {
        setConversation(c.conversation)
        setMessages(m.items)
        setCursor(m.nextCursor)
        markRead()
      })
      .catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    if (!socket) return undefined
    const onNew = ({ message }) => {
      if (message.conversation !== id) return
      setMessages((xs) => (xs.some((x) => x.id === message.id) ? xs : [message, ...xs]))
      if (message.sender !== user.id) {
        setTyping(false)
        markRead()
      }
    }
    const onRead = ({ conversationId, readAt }) => {
      if (conversationId !== id) return
      setMessages((xs) => xs.map((m) => (m.sender === user.id && !m.readAt ? { ...m, readAt } : m)))
    }
    const onTyping = ({ conversationId, isTyping: t }) => conversationId === id && setTyping(t)
    socket.on('message:new', onNew)
    socket.on('message:read', onRead)
    socket.on('typing', onTyping)
    return () => {
      socket.off('message:new', onNew)
      socket.off('message:read', onRead)
      socket.off('typing', onTyping)
    }
  }, [socket, id, user.id, markRead])

  const loadOlder = async () => {
    if (!cursor || loadingOlder) return
    setLoadingOlder(true)
    try {
      const res = await api.messages(id, cursor)
      setMessages((xs) => [...xs, ...res.items])
      setCursor(res.nextCursor)
    } finally {
      setLoadingOlder(false)
    }
  }

  const onChange = (value) => {
    setText(value)
    if (!socket) return
    if (!isTyping.current) {
      isTyping.current = true
      socket.emit('typing:start', { conversationId: id })
    }
    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(() => {
      isTyping.current = false
      socket.emit('typing:stop', { conversationId: id })
    }, 1500)
  }

  const send = async () => {
    const body = text.trim()
    if (!body) return
    setText('')
    clearTimeout(typingTimer.current)
    if (isTyping.current) {
      isTyping.current = false
      socket?.emit('typing:stop', { conversationId: id })
    }
    const add = (m) => setMessages((xs) => (xs.some((x) => x.id === m.id) ? xs : [m, ...xs]))
    try {
      if (socket?.connected) {
        const ack = await socket.timeout(5000).emitWithAck('message:send', { conversationId: id, text: body })
        if (!ack.ok) throw new Error(ack.error)
        add(ack.message)
      } else {
        add((await api.sendMessage(id, body)).message)
      }
    } catch (e) {
      setError(e.message)
      setText(body)
    }
  }

  if (!conversation) return error ? <ErrorText>{error}</ErrorText> : <Spinner full />
  const other = conversation.otherUser
  const online = isOnline(other)
  const lastMine = messages.find((m) => m.sender === user.id)

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Avatar user={other} size={30} online={online} />
              <View>
                <Text style={{ fontWeight: '700', color: colors.text }}>{other?.displayName || other?.username}</Text>
                <Text style={[styles.muted, { fontSize: 11 }]}>{typing ? 'typing…' : online ? 'Online' : 'Offline'}</Text>
              </View>
            </View>
          ),
        }}
      />
      <FlatList
        inverted
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 12 }}
        onEndReached={loadOlder}
        ListFooterComponent={loadingOlder ? <Spinner /> : null}
        ListHeaderComponent={typing ? <Text style={[styles.muted, { marginTop: 6 }]}>{other?.username} is typing…</Text> : null}
        renderItem={({ item }) => {
          const mine = item.sender === user.id
          return (
            <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginVertical: 3 }}>
              <View style={{ maxWidth: '80%', backgroundColor: mine ? colors.brand : '#fff', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
                <Text style={{ color: mine ? '#fff' : colors.text, fontSize: 15 }}>{item.text}</Text>
              </View>
              <Text style={[styles.muted, { fontSize: 11, marginTop: 2 }]}>
                {clockTime(item.createdAt)}
                {mine && item.id === lastMine?.id ? (item.readAt ? ` · Seen ${timeAgo(item.readAt)}` : ' · Sent') : ''}
              </Text>
            </View>
          )
        }}
      />
      <ErrorText>{error}</ErrorText>
      <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#fff' }}>
        <TextInput value={text} onChangeText={onChange} placeholder="Message…" placeholderTextColor="#a8a29e" style={[styles.input, { flex: 1 }]} onSubmitEditing={send} />
        <Button title="Send" onPress={send} disabled={!text.trim()} />
      </View>
    </KeyboardAvoidingView>
  )
}
