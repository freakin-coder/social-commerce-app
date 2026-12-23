import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { mediaUrl } from '../lib/api'

export const colors = {
  brand: '#e11d48',
  brandDark: '#be123c',
  brandLight: '#ffe4e6',
  text: '#1c1917',
  muted: '#78716c',
  border: '#e7e5e4',
  bg: '#fafaf9',
  card: '#ffffff',
  online: '#22c55e',
  danger: '#dc2626',
}

export const CATEGORIES = ['cosmetics', 'fitness', 'fashion', 'food', 'marketplace', 'lifestyle']

export function Avatar({ user, size = 40, online }) {
  const url = mediaUrl(user?.avatarUrl)
  const initials = (user?.displayName || user?.username || '?').slice(0, 1).toUpperCase()
  return (
    <View style={{ width: size, height: size }}>
      {url ? (
        <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.border }} />
      ) : (
        <View style={[styles.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}>
          <Text style={{ color: colors.brandDark, fontWeight: '700', fontSize: size * 0.4 }}>{initials}</Text>
        </View>
      )}
      {online ? (
        <View style={[styles.onlineDot, { width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15 }]} />
      ) : null}
    </View>
  )
}

export function Button({ title, onPress, variant = 'primary', disabled, loading, style, small, icon }) {
  const v = variants[variant]
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        v.container,
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.text.color} size="small" /> : icon}
      <Text style={[styles.buttonText, small && { fontSize: 13 }, v.text]}>{title}</Text>
    </Pressable>
  )
}

const variants = {
  primary: { container: { backgroundColor: colors.brand }, text: { color: '#fff' } },
  secondary: { container: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border }, text: { color: colors.text } },
  ghost: { container: { backgroundColor: 'transparent' }, text: { color: colors.muted } },
  danger: { container: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#fecaca' }, text: { color: colors.danger } },
}

export function Field({ label, style, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput placeholderTextColor="#a8a29e" style={[styles.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, style]} {...props} />
    </View>
  )
}

export function Chip({ label, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  )
}

export const ErrorText = ({ children }) => (children ? <Text style={styles.error}>{children}</Text> : null)

export const Spinner = ({ full }) => (
  <View style={full ? styles.full : { padding: 16 }}>
    <ActivityIndicator color={colors.brand} />
  </View>
)

export const EmptyState = ({ title, subtitle }) => (
  <View style={{ alignItems: 'center', padding: 32 }}>
    <Text style={{ fontWeight: '600', color: colors.text, fontSize: 16 }}>{title}</Text>
    {subtitle ? <Text style={{ color: colors.muted, marginTop: 4, textAlign: 'center' }}>{subtitle}</Text> : null}
  </View>
)

export const Badge = ({ count }) =>
  count > 0 ? (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
    </View>
  ) : null

export const styles = StyleSheet.create({
  full: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  screen: { flex: 1, backgroundColor: colors.bg },
  card: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14 },
  avatarFallback: { backgroundColor: colors.brandLight, alignItems: 'center', justifyContent: 'center' },
  onlineDot: { position: 'absolute', right: 0, bottom: 0, backgroundColor: colors.online, borderWidth: 2, borderColor: '#fff' },
  button: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 11 },
  buttonSmall: { paddingHorizontal: 12, paddingVertical: 6 },
  buttonText: { fontWeight: '600', fontSize: 15 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#d6d3d1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#fff', color: colors.text },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', marginRight: 8 },
  chipActive: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { fontSize: 13, color: colors.text, textTransform: 'capitalize' },
  error: { color: colors.danger, marginVertical: 8 },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  h1: { fontSize: 28, fontWeight: '800', color: colors.text },
  muted: { color: colors.muted },
})
