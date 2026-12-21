import { router } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, ScrollView, View } from 'react-native'
import { PostCard } from '../../components/PostCard'
import { CATEGORIES, Chip, colors, EmptyState, ErrorText, Spinner } from '../../components/ui'
import { useInfiniteList } from '../../hooks/useInfiniteList'
import { api } from '../../lib/api'

export default function Feed() {
  const [scope, setScope] = useState('all')
  const [category, setCategory] = useState('')
  const list = useInfiniteList((cursor) => api.feed({ scope, category, cursor }), [scope, category])

  const header = (
    <View style={{ paddingVertical: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
        <Chip label="For you" active={scope === 'all'} onPress={() => setScope('all')} />
        <Chip label="Following" active={scope === 'following'} onPress={() => setScope('following')} />
        <View style={{ width: 1, backgroundColor: colors.border, marginRight: 8 }} />
        {CATEGORIES.map((c) => (
          <Chip key={c} label={c} active={category === c} onPress={() => setCategory(category === c ? '' : c)} />
        ))}
      </ScrollView>
    </View>
  )

  return (
    <FlatList
      data={list.items}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => (
        <PostCard post={item} onPress={() => router.push(`/post/${item.id}`)} onDeleted={(id) => list.setItems((xs) => xs.filter((x) => x.id !== id))} />
      )}
      ListHeaderComponent={header}
      ListFooterComponent={list.loading ? <Spinner /> : <ErrorText>{list.error}</ErrorText>}
      ListEmptyComponent={!list.loading ? <EmptyState title="No posts yet" subtitle={scope === 'following' ? 'Follow creators to fill your feed.' : 'Be the first to post!'} /> : null}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.brand} />}
    />
  )
}
