import { useState } from 'react'
import { ScrollView } from 'react-native'
import { Button, ErrorText, Field } from '../components/ui'
import { useAuth } from '../context/AuthContext'

export default function Signup() {
  const { signup } = useAuth()
  const [form, setForm] = useState({ email: '', username: '', displayName: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await signup(form)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, maxWidth: 480, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <Field label="Email" value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Username" value={form.username} onChangeText={set('username')} autoCapitalize="none" autoCorrect={false} />
      <Field label="Display name" value={form.displayName} onChangeText={set('displayName')} />
      <Field label="Password (min 6 characters)" value={form.password} onChangeText={set('password')} secureTextEntry />
      <ErrorText>{error}</ErrorText>
      <Button title="Sign up" onPress={submit} loading={busy} disabled={!form.email || !form.username || form.password.length < 6} />
    </ScrollView>
  )
}
