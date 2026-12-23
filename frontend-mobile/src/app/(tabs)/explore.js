import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, ScrollView, View } from 'react-native'
import { PostCard } from '../../components/PostCard'
import { ProductCard } from '../../components/ProductCard'
import { Button, CATEGORIES, Chip, EmptyState, ErrorText, Field, Spinner } from '../../components/ui'
import { UserRow } from '../../components/UserRow'
import { useInfiniteList } from '../../hooks/useInfiniteList'
import { api } from '../../lib/api'

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export default function Explore() {
  const params = useLocalSearchParams()
  const [mode, setMode] = useState(params.tag ? 'tags' : 'people')
  const [query, setQuery] = useState(params.tag || '')
  const [category, setCategory] = useState('')
  const q = useDebounced(query.trim())

  const [lastTag, setLastTag] = useState(params.tag)
  if (params.tag && params.tag !== lastTag) {
    setLastTag(params.tag)
    setMode('tags')
    setQuery(String(params.tag))
  }

  const list = useInfiniteList(
    async (cursor) => {
      if (mode === 'people') return { items: (await api.searchUsers(q)).items, nextCursor: null }
      if (mode === 'products') return api.products({ q, category, cursor })
      return api.feed({ tag: q.replace(/^#/, '').toLowerCase(), cursor })
    },
    [mode, q, category],
  )

  const header = (
    <View style={{ padding: 12 }}>
      <View style={{ flexDirection: 'row', marginBottom: 10 }}>
        <Chip label="People" active={mode === 'people'} onPress={() => setMode('people')} />
        <Chip label="Shop" active={mode === 'products'} onPress={() => setMode('products')} />
        <Chip label="#Tags" active={mode === 'tags'} onPress={() => setMode('tags')} />
      </View>
      <Field
        placeholder={mode === 'people' ? 'Search creators…' : mode === 'products' ? 'Search products…' : 'Hashtag, e.g. skincare'}
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
      />
      {mode === 'products' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {CATEGORIES.map((c) => (
              <Chip key={c} label={c} active={category === c} onPress={() => setCategory(category === c ? '' : c)} />
            ))}
          </ScrollView>
          <Button small variant="secondary" title="+ List a product" style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() => router.push('/new-product')} />
        </>
      ) : null}
    </View>
  )

  const footer = list.loading ? <Spinner /> : <ErrorText>{list.error}</ErrorText>
  const empty = !list.loading ? <EmptyState title="Nothing found" subtitle={mode === 'tags' && !q ? 'Type a hashtag to search posts.' : undefined} /> : null

  if (mode === 'products') {
    return (
      <FlatList
        key="grid"
        data={list.items}
        numColumns={2}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingHorizontal: 6 }}
        renderItem={({ item }) => <ProductCard product={item} />}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={empty}
        onEndReached={list.loadMore}
      />
    )
  }
  return (
    <FlatList
      key={mode}
      data={mode === 'tags' && !q ? [] : list.items}
      keyExtractor={(x) => x.id}
      renderItem={({ item }) => (mode === 'people' ? <UserRow user={item} /> : <PostCard post={item} onPress={() => router.push(`/post/${item.id}`)} />)}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      ListEmptyComponent={empty}
      onEndReached={list.loadMore}
      keyboardShouldPersistTaps="handled"
    />
  )
}
