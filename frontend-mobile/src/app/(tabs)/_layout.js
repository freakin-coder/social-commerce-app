import { Ionicons } from '@expo/vector-icons'
import { router, Tabs } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Badge, colors } from '../../components/ui'
import { useRealtime } from '../../context/RealtimeContext'

function BellButton() {
  const { unreadNotifications } = useRealtime()
  return (
    <Pressable accessibilityLabel="Notifications" onPress={() => router.push('/notifications')} style={{ marginRight: 16 }}>
      <Ionicons name="notifications-outline" size={24} color={colors.text} />
      <View style={{ position: 'absolute', top: -6, right: -8 }}>
        <Badge count={unreadNotifications} />
      </View>
    </Pressable>
  )
}

const icon = (name) =>
  function TabIcon({ color, size, focused }) {
    return <Ionicons name={focused ? name : `${name}-outline`} size={size} color={color} />
  }

export default function TabLayout() {
  const { unreadMessages } = useRealtime()
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        headerRight: () => <BellButton />,
        headerTitleStyle: { fontWeight: '800' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'vibe', headerTintColor: colors.brand, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore', tabBarIcon: icon('search') }} />
      <Tabs.Screen name="create" options={{ title: 'Create', tabBarIcon: icon('add-circle') }} />
      <Tabs.Screen name="messages" options={{ title: 'Chats', tabBarIcon: icon('chatbubbles'), tabBarBadge: unreadMessages || undefined }} />
      <Tabs.Screen name="profile" options={{ title: 'Me', tabBarIcon: icon('person-circle') }} />
    </Tabs>
  )
}
