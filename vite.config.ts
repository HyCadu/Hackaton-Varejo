import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { API_PORT = '8787' } = loadEnv(mode, process.cwd(), 'API_PORT')
  return {
    plugins: [react(), tailwindcss()],
    server: { host: '0.0.0.0', proxy: { '/api': `http://127.0.0.1:${API_PORT}` } },
    build: { target: 'safari16', chunkSizeWarningLimit: 1100 },
  }
})
