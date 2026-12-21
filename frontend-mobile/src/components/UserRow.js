import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { useAuth } from '../context/AuthContext'
import { useRealtime } from '../context/RealtimeContext'
import { FollowButton } from './FollowButton'
import { Avatar, colors, styles } from './ui'

export function UserRow({ user }) {
  const { user: me } = useAuth()
  const { isOnline } = useRealtime()
  return (
    <Pressable onPress={() => router.push(`/user/${user.username}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Avatar user={user} size={44} online={isOnline(user)} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', color: colors.text }}>{user.displayName || user.username}</Text>
        <Text style={styles.muted} numberOfLines={1}>@{user.username}{user.bio ? ` · ${user.bio}` : ''}</Text>
      </View>
      {me && me.id !== user.id ? <FollowButton user={user} /> : null}
    </Pressable>
  )
}
