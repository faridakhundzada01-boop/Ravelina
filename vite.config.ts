import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, '.', '').API_PROXY_TARGET || 'http://127.0.0.1:8000'
  return {
    plugins: [react()],
    // The production CSP permits fonts only from the same origin.
    build: { assetsInlineLimit: path => path.endsWith('.woff2') ? false : undefined },
    server: {
      proxy: {
        '/api': { target, changeOrigin: true },
        '/health': { target, changeOrigin: true },
      },
    },
  }
})
