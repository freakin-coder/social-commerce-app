import { Ionicons } from '@expo/vector-icons'
import { Link, router } from 'expo-router'
import { useState } from 'react'
import { Image, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native'
import { useAuth } from '../context/AuthContext'
import { api, mediaUrl } from '../lib/api'
import { confirm } from '../lib/dialogs'
import { formatPrice, timeAgo } from '../lib/time'
import { Avatar, Button, colors, styles } from './ui'

function RichText({ text }) {
  const parts = text.split(/(#[\p{L}\p{N}_]+)/gu)
  return (
    <Text style={{ fontSize: 15, color: colors.text, lineHeight: 21 }}>
      {parts.map((p, i) =>
        p.startsWith('#') ? (
          <Text key={i} style={{ color: colors.brand, fontWeight: '600' }} onPress={() => router.push({ pathname: '/explore', params: { tag: p.slice(1).toLowerCase() } })}>
            {p}
          </Text>
        ) : (
          p
        ),
      )}
    </Text>
  )
}

export function PostCard({ post: initial, onDeleted, onPress }) {
  const { user } = useAuth()
  const { width } = useWindowDimensions()
  const [post, setPost] = useState(initial)
  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(initial.text)
  const [saving, setSaving] = useState(false)
  const isMine = user && post.author?.id === user.id
  const imageWidth = Math.min(width, 640) - 30

  const toggleLike = async () => {
    const liked = !post.liked
    setPost((p) => ({ ...p, liked, likesCount: p.likesCount + (liked ? 1 : -1) }))
    try {
      const res = await (liked ? api.like(post.id) : api.unlike(post.id))
      setPost((p) => ({ ...p, likesCount: res.likesCount }))
    } catch {
      setPost((p) => ({ ...p, liked: !liked, likesCount: p.likesCount + (liked ? -1 : 1) }))
    }
  }

  const toggleSave = async () => {
    const saved = !post.saved
    setPost((p) => ({ ...p, saved }))
    try {
      await (saved ? api.save(post.id) : api.unsave(post.id))
    } catch {
      setPost((p) => ({ ...p, saved: !saved }))
    }
  }

  const saveEdit = async () => {
    setSaving(true)
    try {
      const res = await api.updatePost(post.id, { text: draft })
      setPost((p) => ({ ...p, ...res.post }))
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setMenu(false)
    if (!(await confirm('Delete post?', 'This cannot be undone.', 'Delete'))) return
    await api.deletePost(post.id)
    onDeleted?.(post.id)
  }

  return (
    <View style={[styles.card, { marginHorizontal: 12, marginBottom: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Link href={`/user/${post.author?.username}`} asChild>
          <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Avatar user={post.author} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: colors.text }}>{post.author?.displayName || post.author?.username}</Text>
              <Text style={styles.muted}>
                @{post.author?.username} · {timeAgo(post.createdAt)}
                {post.category ? ` · ${post.category}` : ''}
              </Text>
            </View>
          </Pressable>
        </Link>
        {isMine ? (
          <Pressable accessibilityLabel="Post options" onPress={() => setMenu((m) => !m)} hitSlop={10}>
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {menu ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <Button small variant="secondary" title="Edit" onPress={() => { setMenu(false); setEditing(true) }} />
          <Button small variant="danger" title="Delete" onPress={remove} />
        </View>
      ) : null}

      <Pressable onPress={onPress} disabled={!onPress} style={{ marginTop: 10 }}>
        {editing ? (
          <View>
            <TextInput value={draft} onChangeText={setDraft} multiline style={[styles.input, { minHeight: 80 }]} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Button small title="Save" onPress={saveEdit} loading={saving} />
              <Button small variant="ghost" title="Cancel" onPress={() => { setEditing(false); setDraft(post.text) }} />
            </View>
          </View>
        ) : post.text ? (
          <RichText text={post.text} />
        ) : null}
      </Pressable>

      {post.images?.length ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ marginTop: 10, borderRadius: 12 }}>
          {post.images.map((img) => (
            <Pressable key={img.url} onPress={onPress} disabled={!onPress}>
              <Image source={{ uri: mediaUrl(img.url) }} style={{ width: imageWidth, height: imageWidth * 0.8, borderRadius: 12, backgroundColor: colors.border }} resizeMode="cover" />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {post.products?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {post.products.map((p) => (
            <Pressable key={p.id} onPress={() => router.push(`/product/${p.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, marginRight: 8 }}>
              <Ionicons name="pricetag-outline" size={14} color={colors.brand} />
              <Text style={{ fontSize: 13 }}>{p.title} · {formatPrice(p.price, p.currency)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 12 }}>
        <Pressable accessibilityLabel={post.liked ? 'Unlike' : 'Like'} onPress={toggleLike} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Ionicons name={post.liked ? 'heart' : 'heart-outline'} size={22} color={post.liked ? colors.brand : colors.muted} />
          <Text style={styles.muted}>{post.likesCount}</Text>
        </Pressable>
        <Pressable accessibilityLabel="Comments" onPress={() => router.push(`/post/${post.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Ionicons name="chatbubble-outline" size={20} color={colors.muted} />
          <Text style={styles.muted}>{post.commentsCount}</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityLabel={post.saved ? 'Unsave' : 'Save'} onPress={toggleSave}>
          <Ionicons name={post.saved ? 'bookmark' : 'bookmark-outline'} size={21} color={post.saved ? colors.text : colors.muted} />
        </Pressable>
      </View>
    </View>
  )
}
