import { Stack, useLocalSearchParams } from 'expo-router'
import { ProfileView } from '../../components/ProfileView'

export default function UserProfile() {
  const { username } = useLocalSearchParams()
  return (
    <>
      <Stack.Screen options={{ title: `@${username}` }} />
      <ProfileView username={String(username)} />
    </>
  )
}
