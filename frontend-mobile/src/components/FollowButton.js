import { useState } from 'react'
import { api } from '../lib/api'
import { Button } from './ui'

export function FollowButton({ user, onChange, small = true }) {
  const [following, setFollowing] = useState(Boolean(user.isFollowing))
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    setBusy(true)
    try {
      const res = following ? await api.unfollow(user.username) : await api.follow(user.username)
      setFollowing(res.isFollowing)
      onChange?.(res)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button small={small} title={following ? 'Following' : 'Follow'} variant={following ? 'secondary' : 'primary'} onPress={toggle} loading={busy} />
  )
}
