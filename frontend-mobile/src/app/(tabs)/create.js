import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, Text, View } from 'react-native'
import { Button, CATEGORIES, Chip, colors, ErrorText, Field, styles } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { api, mediaUrl } from '../../lib/api'
import { pickImages } from '../../lib/pickImages'

export default function Create() {
  const { user } = useAuth()
  const [text, setText] = useState('')
  const [category, setCategory] = useState(user?.category || '')
  const [images, setImages] = useState([])
  const [myProducts, setMyProducts] = useState([])
  const [productIds, setProductIds] = useState([])
  const [uploading, setUploading] = useState(false)
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) api.userProducts(user.username).then((r) => setMyProducts(r.items)).catch(() => {})
  }, [user])

  const addImages = async () => {
    const assets = await pickImages(4 - images.length)
    if (!assets.length) return
    setUploading(true)
    setError('')
    try {
      const res = await api.upload(assets)
      setImages((xs) => [...xs, ...res.items].slice(0, 4))
    } catch (e) {
      setError(e.message)
    } finally {
      setUploading(false)
    }
  }

  const submit = async () => {
    setPosting(true)
    setError('')
    try {
      const res = await api.createPost({ text, category, images, products: productIds })
      setText('')
      setImages([])
      setProductIds([])
      router.push(`/post/${res.post.id}`)
    } catch (e) {
      setError(e.message)
    } finally {
      setPosting(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Field placeholder="Share a look, workout, recipe or find… use #hashtags" value={text} onChangeText={setText} multiline maxLength={2000} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {images.map((img) => (
          <View key={img.url}>
            <Image source={{ uri: mediaUrl(img.url) }} style={{ width: 90, height: 90, borderRadius: 10 }} />
            <Pressable accessibilityLabel="Remove image" onPress={() => setImages((xs) => xs.filter((x) => x.url !== img.url))} style={{ position: 'absolute', top: 4, right: 4, backgroundColor: '#0008', borderRadius: 10 }}>
              <Ionicons name="close" size={16} color="#fff" />
            </Pressable>
          </View>
        ))}
        {images.length < 4 ? (
          <Pressable accessibilityLabel="Add photos" onPress={addImages} style={{ width: 90, height: 90, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={uploading ? 'hourglass-outline' : 'image-outline'} size={26} color={colors.muted} />
            <Text style={[styles.muted, { fontSize: 12 }]}>{uploading ? 'Uploading' : 'Add photos'}</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={[styles.label, { marginTop: 16 }]}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {CATEGORIES.map((c) => (
          <Chip key={c} label={c} active={category === c} onPress={() => setCategory(category === c ? '' : c)} />
        ))}
      </ScrollView>

      {myProducts.length ? (
        <>
          <Text style={[styles.label, { marginTop: 16 }]}>Tag your products</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {myProducts.map((p) => (
              <Chip key={p.id} label={p.title} active={productIds.includes(p.id)} onPress={() => setProductIds((ids) => (ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id]))} />
            ))}
          </ScrollView>
        </>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <Button title="Post" style={{ marginTop: 16 }} onPress={submit} loading={posting} disabled={uploading || (!text.trim() && !images.length)} />
    </ScrollView>
  )
}
