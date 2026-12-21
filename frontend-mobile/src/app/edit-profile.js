import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Avatar, Button, CATEGORIES, Chip, colors, ErrorText, Field, styles } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { pickImages } from '../lib/pickImages'

export default function EditProfile() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState({
    displayName: user.displayName || '',
    username: user.username,
    bio: user.bio || '',
    website: user.website || '',
    category: user.category || '',
    role: user.role || 'user',
    avatarUrl: user.avatarUrl || '',
  })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const changeAvatar = async () => {
    const [asset] = await pickImages(1)
    if (!asset) return
    setUploading(true)
    try {
      const res = await api.upload([asset])
      set('avatarUrl')(res.items[0].url)
    } catch (e) {
      setError(e.message)
    } finally {
      setUploading(false)
    }
  }

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await api.updateMe(form)
      setUser(res.user)
      router.back()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Pressable onPress={changeAvatar} style={{ alignItems: 'center', marginBottom: 16 }}>
        <Avatar user={{ ...user, avatarUrl: form.avatarUrl }} size={96} />
        <Text style={{ color: colors.brand, marginTop: 8, fontWeight: '600' }}>{uploading ? 'Uploading…' : 'Change photo'}</Text>
      </Pressable>
      <Field label="Display name" value={form.displayName} onChangeText={set('displayName')} />
      <Field label="Username" value={form.username} onChangeText={set('username')} autoCapitalize="none" />
      <Field label="Bio" value={form.bio} onChangeText={set('bio')} multiline maxLength={300} />
      <Field label="Website" value={form.website} onChangeText={set('website')} autoCapitalize="none" keyboardType="url" />
      <Text style={styles.label}>Account type</Text>
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        {['user', 'creator', 'seller'].map((r) => <Chip key={r} label={r} active={form.role === r} onPress={() => set('role')(r)} />)}
      </View>
      <Text style={styles.label}>Niche</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {CATEGORIES.map((c) => <Chip key={c} label={c} active={form.category === c} onPress={() => set('category')(form.category === c ? '' : c)} />)}
      </ScrollView>
      <ErrorText>{error}</ErrorText>
      <Button title="Save" style={{ marginTop: 16 }} onPress={save} loading={busy} disabled={uploading} />
    </ScrollView>
  )
}
