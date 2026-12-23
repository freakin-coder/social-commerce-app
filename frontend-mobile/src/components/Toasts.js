import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRealtime } from '../context/RealtimeContext'
import { Avatar, colors } from './ui'

const describe = (n) =>
  ({
    like: 'liked your post',
    comment: 'commented on your post',
    follow: 'started following you',
    message: 'sent you a message',
  })[n.type] || 'sent you a notification'

export function Toasts() {
  const realtime = useRealtime()
  const insets = useSafeAreaInsets()
  if (!realtime?.toasts.length) return null
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, gap: 8 }}>
      {realtime.toasts.map((n) => (
        <Pressable
          key={n.id}
          onPress={() => n.conversation ? router.push(`/chat/${n.conversation}`) : n.post ? router.push(`/post/${n.post}`) : n.actor && router.push(`/user/${n.actor.username}`)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.text, borderRadius: 14, padding: 12 }}
        >
          <Avatar user={n.actor} size={32} />
          <Text style={{ color: '#fff', flex: 1 }} numberOfLines={2}>
            <Text style={{ fontWeight: '700' }}>{n.actor?.username} </Text>
            {describe(n)}
            {n.text ? `: ${n.text}` : ''}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}
