import { router } from 'expo-router'
import { useState } from 'react'
import { Image, ScrollView, Text, View } from 'react-native'
import { Button, CATEGORIES, Chip, ErrorText, Field, styles } from '../components/ui'
import { api, mediaUrl } from '../lib/api'
import { pickImages } from '../lib/pickImages'

export default function NewProduct() {
  const [form, setForm] = useState({ title: '', description: '', price: '', currency: 'USD', category: '', affiliateUrl: '', stock: '' })
  const [images, setImages] = useState([])
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const addImages = async () => {
    const assets = await pickImages(4 - images.length)
    if (!assets.length) return
    setUploading(true)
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
    const price = Number(String(form.price).trim().replace(',', '.'))
    if (!String(form.price).trim() || !Number.isFinite(price) || price < 0) {
      setError('Enter a valid price, e.g. 12.50')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await api.createProduct({
        ...form,
        price,
        stock: form.stock ? Number(form.stock) : 0,
        currency: form.currency.toUpperCase(),
        images,
      })
      router.replace(`/product/${res.product.id}`)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Field label="Title" value={form.title} onChangeText={set('title')} />
      <Field label="Description" value={form.description} onChangeText={set('description')} multiline />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 2 }}><Field label="Price" value={form.price} onChangeText={set('price')} keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Currency" value={form.currency} onChangeText={set('currency')} autoCapitalize="characters" maxLength={3} /></View>
        <View style={{ flex: 1 }}><Field label="Stock" value={form.stock} onChangeText={set('stock')} keyboardType="number-pad" /></View>
      </View>
      <Field label="Affiliate / buy link (optional)" value={form.affiliateUrl} onChangeText={set('affiliateUrl')} autoCapitalize="none" keyboardType="url" />
      <Text style={styles.label}>Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {CATEGORIES.map((c) => <Chip key={c} label={c} active={form.category === c} onPress={() => set('category')(form.category === c ? '' : c)} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {images.map((img) => <Image key={img.url} source={{ uri: mediaUrl(img.url) }} style={{ width: 80, height: 80, borderRadius: 10 }} />)}
      </View>
      <Button variant="secondary" title={uploading ? 'Uploading…' : 'Add photos'} onPress={addImages} disabled={uploading || images.length >= 4} />
      <ErrorText>{error}</ErrorText>
      <Button title="Publish product" style={{ marginTop: 12 }} onPress={submit} loading={busy} disabled={!form.title || !form.price || uploading} />
    </ScrollView>
  )
}
