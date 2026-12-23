import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'

export default function FollowButton({ username, isFollowing: initial, onChange, small = false }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [following, setFollowing] = useState(initial)
  const [busy, setBusy] = useState(false)
  if (user?.username === username) return null

  const toggle = async () => {
    if (!user) return navigate('/login')
    setBusy(true)
    try {
      const r = following ? await api.unfollow(username) : await api.follow(username)
      setFollowing(r.isFollowing)
      onChange?.(r)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button onClick={toggle} disabled={busy} className={`${following ? 'btn-secondary' : 'btn-primary'} ${small ? 'px-3 py-1 text-xs' : ''}`}>
      {following ? 'Following' : 'Follow'}
    </button>
  )
}
