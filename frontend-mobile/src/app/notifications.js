import { router, useIsFocused } from 'expo-router'
import { useEffect } from 'react'
import { FlatList, Pressable, Text, View } from 'react-native'
import { Avatar, colors, EmptyState, Spinner, styles } from '../components/ui'
import { useRealtime } from '../context/RealtimeContext'
import { useInfiniteList } from '../hooks/useInfiniteList'
import { api } from '../lib/api'
import { timeAgo } from '../lib/time'

const verb = { like: 'liked your post', comment: 'commented on your post', follow: 'started following you', message: 'sent you a message' }

export default function Notifications() {
  const { socket, setUnreadNotifications } = useRealtime()
  const list = useInfiniteList((cursor) => api.notifications(cursor), [])

  const focused = useIsFocused()
  useEffect(() => {
    if (focused) api.readAllNotifications().then(() => setUnreadNotifications(0)).catch(() => {})
  }, [focused, setUnreadNotifications])

  const { setItems } = list
  useEffect(() => {
    if (!socket) return
    const onNew = (n) => {
      setItems((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]))
      if (focused) api.readAllNotifications().then(() => setUnreadNotifications(0)).catch(() => {})
    }
    socket.on('notification:new', onNew)
    return () => socket.off('notification:new', onNew)
  }, [socket, setItems, setUnreadNotifications, focused])

  const open = (n) => {
    if (n.conversation) router.push(`/chat/${n.conversation}`)
    else if (n.post) router.push(`/post/${n.post}`)
    else if (n.actor) router.push(`/user/${n.actor.username}`)
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(n) => n.id}
      renderItem={({ item }) => (
        <Pressable onPress={() => open(item)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, backgroundColor: item.read ? '#fff' : colors.brandLight, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <Avatar user={item.actor} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text }}>
              <Text style={{ fontWeight: '700' }}>{item.actor?.username} </Text>
              {verb[item.type] || item.type}
              {item.text ? `: “${item.text}”` : ''}
            </Text>
            <Text style={[styles.muted, { fontSize: 12, marginTop: 2 }]}>{timeAgo(item.createdAt)}</Text>
          </View>
        </Pressable>
      )}
      ListFooterComponent={list.loading ? <Spinner /> : null}
      ListEmptyComponent={!list.loading ? <EmptyState title="You're all caught up" /> : null}
      onEndReached={list.loadMore}
      onRefresh={list.refresh}
      refreshing={list.refreshing}
    />
  )
}
