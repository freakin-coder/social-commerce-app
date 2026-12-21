import { useState } from 'react'
import { ScrollView, Text } from 'react-native'
import { Button, ErrorText, Field, styles } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

// Step 1 emails a reset code; step 2 exchanges code + new password for a fresh session.
export default function ForgotPassword() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [sent, setSent] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const request = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await api.forgotPassword(email)
      setMessage(res.devResetToken ? `${res.message} (dev mode: code pre-filled)` : res.message)
      if (res.devResetToken) setToken(res.devResetToken)
      setSent(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    setBusy(true)
    setError('')
    try {
      await resetPassword(token.trim(), password)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, maxWidth: 480, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" editable={!sent} />
      {!sent ? (
        <Button title="Send reset code" onPress={request} loading={busy} disabled={!email} />
      ) : (
        <>
          <Text style={[styles.muted, { marginBottom: 12 }]}>{message}</Text>
          <Field label="Reset code" value={token} onChangeText={setToken} autoCapitalize="none" />
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry />
          <Button title="Reset password" onPress={reset} loading={busy} disabled={!token || password.length < 6} />
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </ScrollView>
  )
}
