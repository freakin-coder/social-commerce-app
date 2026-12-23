import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { Avatar, Badge, colors, EmptyState, ErrorText, Spinner, styles } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useRealtime } from '../../context/RealtimeContext'
import { api } from '../../lib/api'
import { timeAgo } from '../../lib/time'

export default function Messages() {
  const { user } = useAuth()
  const { socket, isOnline } = useRealtime()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await api.conversations()
      setItems(res.items)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load]),
  )

  useEffect(() => {
    if (!socket) return undefined
    const onNew = ({ conversation }) =>
      setItems((xs) => [conversation, ...(xs || []).filter((c) => c.id !== conversation.id)])
    socket.on('message:new', onNew)
    return () => socket.off('message:new', onNew)
  }, [socket])

  if (!items) return error ? <ErrorText>{error}</ErrorText> : <Spinner full />

  return (
    <FlatList
      data={items}
      keyExtractor={(c) => c.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false) }} />}
      ListEmptyComponent={<EmptyState title="No conversations" subtitle="Open a profile and tap Message to start chatting." />}
      renderItem={({ item }) => {
        const other = item.otherUser
        const mine = item.lastMessage?.sender === user.id
        return (
          <Pressable onPress={() => router.push(`/chat/${item.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Avatar user={other} size={48} online={isOnline(other)} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontWeight: '700', color: colors.text }}>{other?.displayName || other?.username}</Text>
                {item.lastMessageAt ? <Text style={[styles.muted, { fontSize: 12 }]}>{timeAgo(item.lastMessageAt)}</Text> : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
                <Text numberOfLines={1} style={[item.unreadCount ? { color: colors.text, fontWeight: '600' } : styles.muted, { flex: 1 }]}>
                  {item.lastMessage ? `${mine ? 'You: ' : ''}${item.lastMessage.text || 'Photo'}` : 'Say hi 👋'}
                </Text>
                <Badge count={item.unreadCount} />
              </View>
            </View>
          </Pressable>
        )
      }}
    />
  )
}
