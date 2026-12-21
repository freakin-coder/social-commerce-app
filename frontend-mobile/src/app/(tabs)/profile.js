import { ProfileView } from '../../components/ProfileView'
import { useAuth } from '../../context/AuthContext'

export default function MyProfile() {
  const { user } = useAuth()
  return <ProfileView username={user.username} />
}
