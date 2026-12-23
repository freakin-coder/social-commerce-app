export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const TOKEN_KEY = 'vibe.token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Server-relative upload paths (/uploads/...) need the API origin prepended.
export const mediaUrl = (url) => (!url ? '' : url.startsWith('/') ? `${API_URL}${url}` : url)

export async function request(path, { method = 'GET', body, formData } = {}) {
  const headers = {}
  const token = getToken()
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
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
  return s ? `?${s}` : ''
}

export const api = {
  // auth
  signup: (data) => request('/auth/signup', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: () => request('/auth/me'),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, password) => request('/auth/reset-password', { method: 'POST', body: { token, password } }),
  // users
  searchUsers: (q) => request(`/users${qs({ q })}`),
  getUser: (username) => request(`/users/${username}`),
  updateMe: (data) => request('/users/me', { method: 'PATCH', body: data }),
  userPosts: (username, cursor) => request(`/users/${username}/posts${qs({ cursor })}`),
  userProducts: (username) => request(`/users/${username}/products`),
  followers: (username, cursor) => request(`/users/${username}/followers${qs({ cursor })}`),
  following: (username, cursor) => request(`/users/${username}/following${qs({ cursor })}`),
  follow: (username) => request(`/users/${username}/follow`, { method: 'POST' }),
  unfollow: (username) => request(`/users/${username}/follow`, { method: 'DELETE' }),
  // posts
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
  // uploads
  upload: (files) => {
    const fd = new FormData()
    ;[...files].forEach((f) => fd.append('images', f))
    return request('/uploads', { method: 'POST', formData: fd })
  },
  // chat
  conversations: () => request('/chat/conversations'),
  openConversation: (userId) => request('/chat/conversations', { method: 'POST', body: { userId } }),
  getConversation: (id) => request(`/chat/conversations/${id}`),
  messages: (id, cursor) => request(`/chat/conversations/${id}/messages${qs({ cursor })}`),
  sendMessage: (id, text) => request(`/chat/conversations/${id}/messages`, { method: 'POST', body: { text } }),
  markRead: (id) => request(`/chat/conversations/${id}/read`, { method: 'POST' }),
  chatUnread: () => request('/chat/unread-count'),
  // notifications
  notifications: (cursor) => request(`/notifications${qs({ cursor })}`),
  notificationsUnread: () => request('/notifications/unread-count'),
  readAllNotifications: () => request('/notifications/read-all', { method: 'POST' }),
  // products
  products: (params) => request(`/products${qs(params)}`),
  getProduct: (id) => request(`/products/${id}`),
  createProduct: (data) => request('/products', { method: 'POST', body: data }),
  updateProduct: (id, data) => request(`/products/${id}`, { method: 'PATCH', body: data }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  importProducts: (body) => request('/products/import', { method: 'POST', body }),
  // ai advisor
  advisorStatus: () => request('/advisor/status'),
  advisorChat: (message, threadId) => request('/advisor/chat', { method: 'POST', body: { message, threadId } }),
  advisorThreads: () => request('/advisor/threads'),
  advisorThread: (id) => request(`/advisor/threads/${id}`),
  advisorDeleteThread: (id) => request(`/advisor/threads/${id}`, { method: 'DELETE' }),
  advisorAnalytics: () => request('/advisor/analytics'),
}
