import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Linking, Pressable, Text, View } from 'react-native'
import { useAuth } from '../context/AuthContext'
import { useRealtime } from '../context/RealtimeContext'
import { useInfiniteList } from '../hooks/useInfiniteList'
import { api } from '../lib/api'
import { timeAgo } from '../lib/time'
import { FollowButton } from './FollowButton'
import { PostCard } from './PostCard'
import { ProductCard } from './ProductCard'
import { Avatar, Button, Chip, colors, EmptyState, ErrorText, Spinner, styles } from './ui'

const Stat = ({ value, label, onPress }) => (
  <Pressable onPress={onPress} disabled={!onPress} style={{ alignItems: 'center', flex: 1 }}>
    <Text style={{ fontWeight: '800', fontSize: 17, color: colors.text }}>{value}</Text>
    <Text style={[styles.muted, { fontSize: 12 }]}>{label}</Text>
  </Pressable>
)

export function ProfileView({ username }) {
  const { user: me, logout } = useAuth()
  const { isOnline } = useRealtime()
  const [profile, setProfile] = useState(null)
  const [products, setProducts] = useState([])
  const [tab, setTab] = useState('posts')
  const [error, setError] = useState('')
  const [opening, setOpening] = useState(false)
  const posts = useInfiniteList((cursor) => api.userPosts(username, cursor), [username])

  useFocusEffect(
    useCallback(() => {
      api.getUser(username).then((r) => setProfile(r.user)).catch((e) => setError(e.message))
      api.userProducts(username).then((r) => setProducts(r.items)).catch(() => {})
    }, [username]),
  )

  if (!profile) return error ? <ErrorText>{error}</ErrorText> : <Spinner full />
  const isMe = me?.id === profile.id

  const message = async () => {
    setOpening(true)
    try {
      const res = await api.openConversation(profile.id)
      router.push(`/chat/${res.conversation.id}`)
    } finally {
      setOpening(false)
    }
  }

  const header = (
    <View style={{ padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Avatar user={profile} size={80} online={!isMe && isOnline(profile)} />
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <Stat value={profile.postsCount} label="Posts" />
          <Stat value={profile.followersCount} label="Followers" onPress={() => router.push({ pathname: '/follows/[username]', params: { username, type: 'followers' } })} />
          <Stat value={profile.followingCount} label="Following" onPress={() => router.push({ pathname: '/follows/[username]', params: { username, type: 'following' } })} />
        </View>
      </View>
      <Text style={{ fontWeight: '800', fontSize: 18, marginTop: 12, color: colors.text }}>{profile.displayName || profile.username}</Text>
      <Text style={styles.muted}>
        @{profile.username}
        {profile.role !== 'user' ? ` · ${profile.role}` : ''}
        {profile.category ? ` · ${profile.category}` : ''}
        {!isMe ? (isOnline(profile) ? ' · online' : profile.lastSeenAt ? ` · seen ${timeAgo(profile.lastSeenAt)} ago` : '') : ''}
      </Text>
      {profile.bio ? <Text style={{ marginTop: 8, color: colors.text }}>{profile.bio}</Text> : null}
      {profile.website ? (
        <Text style={{ color: colors.brand, marginTop: 4 }} onPress={() => Linking.openURL(profile.website)}>{profile.website.replace(/^https?:\/\//, '')}</Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
        {isMe ? (
          <>
            <Button small variant="secondary" title="Edit profile" onPress={() => router.push('/edit-profile')} />
            <Button small variant="secondary" title="Saved" onPress={() => router.push('/saved')} />
            <Button small variant="ghost" title="Log out" onPress={logout} />
          </>
        ) : (
          <>
            <FollowButton key={profile.id + profile.isFollowing} user={profile} onChange={(r) => setProfile((p) => ({ ...p, isFollowing: r.isFollowing, followersCount: r.followersCount }))} />
            <Button small variant="secondary" title="Message" onPress={message} loading={opening} />
          </>
        )}
      </View>
      {profile.followsYou && !isMe ? <Text style={[styles.muted, { marginTop: 8, fontSize: 12 }]}>Follows you</Text> : null}
      <View style={{ flexDirection: 'row', marginTop: 14 }}>
        <Chip label="Posts" active={tab === 'posts'} onPress={() => setTab('posts')} />
        <Chip label={`Shop (${products.length})`} active={tab === 'shop'} onPress={() => setTab('shop')} />
      </View>
    </View>
  )

  if (tab === 'shop') {
    return (
      <FlatList
        key="shop"
        data={products}
        numColumns={2}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: 6 }}
        renderItem={({ item }) => <ProductCard product={item} />}
        ListEmptyComponent={<EmptyState title="No products yet" subtitle={isMe ? 'List products from Explore → Shop.' : undefined} />}
      />
    )
  }
  return (
    <FlatList
      key="posts"
      data={posts.items}
      keyExtractor={(p) => p.id}
      ListHeaderComponent={header}
      renderItem={({ item }) => <PostCard post={item} onPress={() => router.push(`/post/${item.id}`)} onDeleted={(id) => posts.setItems((xs) => xs.filter((x) => x.id !== id))} />}
      ListFooterComponent={posts.loading ? <Spinner /> : null}
      ListEmptyComponent={!posts.loading ? <EmptyState title="No posts yet" /> : null}
      onEndReached={posts.loadMore}
    />
  )
}
