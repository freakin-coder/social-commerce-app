import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.API_PROXY_TARGET || 'http://localhost:4000'
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: true,
      port: 5173,
      // In dev the web app talks to the API through this proxy, so no CORS/URL config is needed.
      proxy: {
        '/api': target,
        '/uploads': target,
        '/socket.io': { target, ws: true },
      },
    },
  }
})
