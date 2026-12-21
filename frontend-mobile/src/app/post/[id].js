import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native'
import { PostCard } from '../../components/PostCard'
import { Avatar, Button, colors, EmptyState, ErrorText, Spinner, styles } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useInfiniteList } from '../../hooks/useInfiniteList'
import { api } from '../../lib/api'
import { confirm } from '../../lib/dialogs'
import { timeAgo } from '../../lib/time'

export default function PostDetail() {
  const { id } = useLocalSearchParams()
  const { user } = useAuth()
  const [post, setPost] = useState(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const comments = useInfiniteList((cursor) => api.comments(id, cursor), [id])

  useEffect(() => {
    api.getPost(id).then((r) => setPost(r.post)).catch((e) => setError(e.message))
  }, [id])

  const send = async () => {
    if (!text.trim()) return
    setSending(true)
    try {
      const res = await api.addComment(id, text.trim())
      comments.setItems((xs) => [...xs, res.comment])
      setPost((p) => ({ ...p, commentsCount: p.commentsCount + 1 }))
      setText('')
    } catch (e) {
      setError(e.message)
    } finally {
      setSending(false)
    }
  }

  const removeComment = async (c) => {
    if (!(await confirm('Delete comment?', undefined, 'Delete'))) return
    await api.deleteComment(id, c.id)
    comments.setItems((xs) => xs.filter((x) => x.id !== c.id))
    setPost((p) => ({ ...p, commentsCount: p.commentsCount - 1 }))
  }

  if (!post) return error ? <ErrorText>{error}</ErrorText> : <Spinner full />

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList
        data={comments.items}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={
          <View style={{ paddingTop: 12 }}>
            <PostCard key={`${post.id}-${post.commentsCount}`} post={post} onDeleted={() => router.back()} />
            <Text style={[styles.label, { marginHorizontal: 16 }]}>Comments ({post.commentsCount})</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onLongPress={() => item.author?.id === user.id && removeComment(item)} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Avatar user={item.author} size={32} />
            <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ fontWeight: '700', color: colors.text }}>
                {item.author?.username} <Text style={[styles.muted, { fontWeight: '400', fontSize: 12 }]}>{timeAgo(item.createdAt)}</Text>
              </Text>
              <Text style={{ color: colors.text, marginTop: 2 }}>{item.text}</Text>
              {item.author?.id === user.id ? (
                <Text style={[styles.muted, { fontSize: 12, marginTop: 4 }]} onPress={() => removeComment(item)}>Delete</Text>
              ) : null}
            </View>
          </Pressable>
        )}
        ListEmptyComponent={!comments.loading ? <EmptyState title="No comments yet" subtitle="Start the conversation." /> : null}
        ListFooterComponent={comments.loading ? <Spinner /> : null}
        onEndReached={comments.loadMore}
      />
      <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#fff' }}>
        <TextInput value={text} onChangeText={setText} placeholder="Add a comment…" placeholderTextColor="#a8a29e" style={[styles.input, { flex: 1 }]} onSubmitEditing={send} />
        <Button title="Post" onPress={send} loading={sending} disabled={!text.trim()} />
      </View>
    </KeyboardAvoidingView>
  )
}
