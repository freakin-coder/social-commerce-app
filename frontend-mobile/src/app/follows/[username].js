import { Stack, useLocalSearchParams } from 'expo-router'
import { FlatList } from 'react-native'
import { EmptyState, Spinner } from '../../components/ui'
import { UserRow } from '../../components/UserRow'
import { useInfiniteList } from '../../hooks/useInfiniteList'
import { api } from '../../lib/api'

export default function Follows() {
  const { username, type = 'followers' } = useLocalSearchParams()
  const list = useInfiniteList((cursor) => (type === 'following' ? api.following(username, cursor) : api.followers(username, cursor)), [username, type])
  return (
    <>
      <Stack.Screen options={{ title: type === 'following' ? 'Following' : 'Followers' }} />
      <FlatList
        data={list.items}
        keyExtractor={(u) => u.id}
        renderItem={({ item }) => <UserRow user={item} />}
        ListFooterComponent={list.loading ? <Spinner /> : null}
        ListEmptyComponent={!list.loading ? <EmptyState title="Nobody here yet" /> : null}
        onEndReached={list.loadMore}
      />
    </>
  )
}
