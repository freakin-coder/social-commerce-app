import { router } from 'expo-router'
import { Image, Pressable, Text, View } from 'react-native'
import { mediaUrl } from '../lib/api'
import { formatPrice } from '../lib/time'
import { colors, styles } from './ui'

export function ProductCard({ product }) {
  const img = product.images?.[0]?.url
  return (
    <Pressable onPress={() => router.push(`/product/${product.id}`)} style={[styles.card, { flex: 1, margin: 6, padding: 0, overflow: 'hidden' }]}>
      {img ? (
        <Image source={{ uri: mediaUrl(img) }} style={{ width: '100%', aspectRatio: 1, backgroundColor: colors.border }} />
      ) : (
        <View style={{ width: '100%', aspectRatio: 1, backgroundColor: colors.brandLight }} />
      )}
      <View style={{ padding: 10 }}>
        <Text numberOfLines={1} style={{ fontWeight: '600', color: colors.text }}>{product.title}</Text>
        <Text style={{ color: colors.brand, fontWeight: '700', marginTop: 2 }}>{formatPrice(product.price, product.currency)}</Text>
        {product.seller?.username ? <Text numberOfLines={1} style={[styles.muted, { fontSize: 12 }]}>@{product.seller.username}</Text> : null}
      </View>
    </Pressable>
  )
}
