import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Toasts } from '../components/Toasts'
import { colors, Spinner } from '../components/ui'
import { AuthProvider, useAuth } from '../context/AuthContext'
import { RealtimeProvider } from '../context/RealtimeContext'

function RootStack() {
  const { user, ready } = useAuth()
  if (!ready) return <Spinner full />
  return (
    <Stack screenOptions={{ headerTintColor: colors.text, headerBackTitle: 'Back', contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ title: 'Create account' }} />
        <Stack.Screen name="forgot-password" options={{ title: 'Reset password' }} />
      </Stack.Protected>
      <Stack.Protected guard={Boolean(user)}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="post/[id]" options={{ title: 'Post' }} />
        <Stack.Screen name="user/[username]" options={{ title: 'Profile' }} />
        <Stack.Screen name="follows/[username]" options={{ title: 'Connections' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
        <Stack.Screen name="product/[id]" options={{ title: 'Product' }} />
        <Stack.Screen name="new-product" options={{ title: 'New product' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
        <Stack.Screen name="saved" options={{ title: 'Saved' }} />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RealtimeProvider>
          <View style={{ flex: 1 }}>
            <StatusBar style="dark" />
            <RootStack />
            <Toasts />
          </View>
        </RealtimeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  )
}
