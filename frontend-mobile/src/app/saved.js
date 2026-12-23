import { router } from 'expo-router'
import { FlatList } from 'react-native'
import { PostCard } from '../components/PostCard'
import { EmptyState, Spinner } from '../components/ui'
import { useInfiniteList } from '../hooks/useInfiniteList'
import { api } from '../lib/api'

export default function Saved() {
  const list = useInfiniteList((cursor) => api.savedPosts(cursor), [])
  return (
    <FlatList
      data={list.items}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ paddingTop: 12 }}
      renderItem={({ item }) => <PostCard post={item} onPress={() => router.push(`/post/${item.id}`)} />}
      ListFooterComponent={list.loading ? <Spinner /> : null}
      ListEmptyComponent={!list.loading ? <EmptyState title="Nothing saved yet" subtitle="Tap the bookmark on any post to save it." /> : null}
      onEndReached={list.loadMore}
      onRefresh={list.refresh}
      refreshing={list.refreshing}
    />
  )
}
