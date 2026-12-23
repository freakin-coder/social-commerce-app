import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Image, Linking, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { Avatar, Button, colors, ErrorText, Spinner, styles } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { api, mediaUrl } from '../../lib/api'
import { confirm } from '../../lib/dialogs'
import { formatPrice } from '../../lib/time'

export default function ProductDetail() {
  const { id } = useLocalSearchParams()
  const { user } = useAuth()
  const { width } = useWindowDimensions()
  const [product, setProduct] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.getProduct(id).then((r) => setProduct(r.product)).catch((e) => setError(e.message))
  }, [id])

  if (!product) return error ? <ErrorText>{error}</ErrorText> : <Spinner full />
  const isMine = product.seller?.id === user.id
  const size = Math.min(width, 640)

  const chat = async () => {
    setBusy(true)
    try {
      const res = await api.openConversation(product.seller.id)
      router.push(`/chat/${res.conversation.id}`)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!(await confirm('Delete product?', undefined, 'Delete'))) return
    await api.deleteProduct(product.id)
    router.back()
  }

  return (
    <ScrollView>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
        {(product.images.length ? product.images : [{ url: '' }]).map((img, i) =>
          img.url ? (
            <Image key={img.url} source={{ uri: mediaUrl(img.url) }} style={{ width: size, height: size, backgroundColor: colors.border }} />
          ) : (
            <View key={i} style={{ width: size, height: size * 0.6, backgroundColor: colors.brandLight }} />
          ),
        )}
      </ScrollView>
      <View style={{ padding: 16, gap: 8 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>{product.title}</Text>
        <Text style={{ fontSize: 20, fontWeight: '700', color: colors.brand }}>{formatPrice(product.price, product.currency)}</Text>
        <Text style={styles.muted}>
          {product.category ? `${product.category} · ` : ''}
          {product.stock > 0 ? `${product.stock} in stock` : 'Made to order'}
        </Text>
        {product.description ? <Text style={{ color: colors.text, lineHeight: 21 }}>{product.description}</Text> : null}
        <Pressable onPress={() => router.push(`/user/${product.seller.username}`)} style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }]}>
          <Avatar user={product.seller} size={40} />
          <View>
            <Text style={{ fontWeight: '700' }}>{product.seller.displayName || product.seller.username}</Text>
            <Text style={styles.muted}>Visit shop</Text>
          </View>
        </Pressable>
        <View style={{ gap: 8, marginTop: 8 }}>
          {product.affiliateUrl ? <Button title="Buy now" onPress={() => Linking.openURL(product.affiliateUrl)} /> : null}
          {isMine ? (
            <Button variant="danger" title="Delete product" onPress={remove} />
          ) : (
            <Button variant="secondary" title="Message seller" onPress={chat} loading={busy} />
          )}
        </View>
      </View>
    </ScrollView>
  )
}
