import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:8000'
  return {
    plugins: [react(), {
      name: 'share-image-origin',
      transformIndexHtml(html) {
        if (!env.PUBLIC_SITE_ORIGIN) return
        const url = new URL(env.PUBLIC_SITE_ORIGIN)
        if (url.protocol !== 'https:') throw new Error('PUBLIC_SITE_ORIGIN must use HTTPS')
        return html.replace('content="/ravelina-share.png"', `content="${url.origin}/ravelina-share.png"`)
      },
    }],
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
