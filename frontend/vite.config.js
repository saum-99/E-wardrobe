import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy API + uploads so the browser stays same-origin (avoids CORS)
    proxy: {
      '/items': 'http://127.0.0.1:8000',
      '/outfits/generate': 'http://127.0.0.1:8000',
      '/outfits/saved': 'http://127.0.0.1:8000',
      '/buy-check': 'http://127.0.0.1:8000',
      '/health': 'http://127.0.0.1:8000',
      '/uploads': 'http://127.0.0.1:8000',
    },
  },
})
