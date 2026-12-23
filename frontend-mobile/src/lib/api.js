import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { Platform } from 'react-native'

// EXPO_PUBLIC_API_URL wins; otherwise reuse the Metro dev-server host so physical devices reach the backend on :4000.
function resolveApiUrl() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:4000`
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0]
  if (host) return `http://${host}:4000`
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000'
}

export const API_URL = resolveApiUrl()
const TOKEN_KEY = 'vibe.token'
let token = null

export const getToken = () => token
export async function loadToken() {
  token = await AsyncStorage.getItem(TOKEN_KEY)
  return token
}
export async function setToken(t) {
  token = t || null
  if (t) await AsyncStorage.setItem(TOKEN_KEY, t)
  else await AsyncStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const mediaUrl = (url) => (!url ? '' : url.startsWith('/') ? `${API_URL}${url}` : url)

export async function request(path, { method = 'GET', body, formData } = {}) {
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers,
    body: formData || (body !== undefined ? JSON.stringify(body) : undefined),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`)
  return data
}

const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  return entries.length ? `?${entries.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}` : ''
}

async function appendAsset(fd, asset, i) {
  const name = asset.fileName || `photo-${Date.now()}-${i}.jpg`
  const type = asset.mimeType || 'image/jpeg'
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob()
    fd.append('images', blob, name)
  } else {
    fd.append('images', { uri: asset.uri, name, type })
  }
}

export const api = {
  signup: (data) => request('/auth/signup', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (resetToken, password) => request('/auth/reset-password', { method: 'POST', body: { token: resetToken, password } }),

  searchUsers: (q) => request(`/users${qs({ q })}`),
  getUser: (username) => request(`/users/${username}`),
  updateMe: (data) => request('/users/me', { method: 'PATCH', body: data }),
  userPosts: (username, cursor) => request(`/users/${username}/posts${qs({ cursor })}`),
  userProducts: (username) => request(`/users/${username}/products`),
  followers: (username, cursor) => request(`/users/${username}/followers${qs({ cursor })}`),
  following: (username, cursor) => request(`/users/${username}/following${qs({ cursor })}`),
  follow: (username) => request(`/users/${username}/follow`, { method: 'POST' }),
  unfollow: (username) => request(`/users/${username}/follow`, { method: 'DELETE' }),

  feed: (params) => request(`/posts${qs(params)}`),
  savedPosts: (cursor) => request(`/posts/saved${qs({ cursor })}`),
  getPost: (id) => request(`/posts/${id}`),
  createPost: (data) => request('/posts', { method: 'POST', body: data }),
  updatePost: (id, data) => request(`/posts/${id}`, { method: 'PATCH', body: data }),
  deletePost: (id) => request(`/posts/${id}`, { method: 'DELETE' }),
  like: (id) => request(`/posts/${id}/like`, { method: 'POST' }),
  unlike: (id) => request(`/posts/${id}/like`, { method: 'DELETE' }),
  save: (id) => request(`/posts/${id}/save`, { method: 'POST' }),
  unsave: (id) => request(`/posts/${id}/save`, { method: 'DELETE' }),
  comments: (id, cursor) => request(`/posts/${id}/comments${qs({ cursor })}`),
  addComment: (id, text) => request(`/posts/${id}/comments`, { method: 'POST', body: { text } }),
  deleteComment: (id, commentId) => request(`/posts/${id}/comments/${commentId}`, { method: 'DELETE' }),

  upload: async (assets) => {
    const fd = new FormData()
    for (let i = 0; i < assets.length; i++) await appendAsset(fd, assets[i], i)
    return request('/uploads', { method: 'POST', formData: fd })
  },

  conversations: () => request('/chat/conversations'),
  openConversation: (userId) => request('/chat/conversations', { method: 'POST', body: { userId } }),
  getConversation: (id) => request(`/chat/conversations/${id}`),
  messages: (id, cursor) => request(`/chat/conversations/${id}/messages${qs({ cursor })}`),
  sendMessage: (id, text) => request(`/chat/conversations/${id}/messages`, { method: 'POST', body: { text } }),
  markRead: (id) => request(`/chat/conversations/${id}/read`, { method: 'POST' }),
  chatUnread: () => request('/chat/unread-count'),

  notifications: (cursor) => request(`/notifications${qs({ cursor })}`),
  notificationsUnread: () => request('/notifications/unread-count'),
  readAllNotifications: () => request('/notifications/read-all', { method: 'POST' }),

  products: (params) => request(`/products${qs(params)}`),
  getProduct: (id) => request(`/products/${id}`),
  createProduct: (data) => request('/products', { method: 'POST', body: data }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
}
