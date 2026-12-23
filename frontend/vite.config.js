import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    // Di dalam Docker, backend dijangkau lewat nama service compose.
    // Browser tetap bicara ke origin :5173, jadi tidak ada masalah CORS.
    proxy: {
      '/api': 'http://backend:3100',
      // File gambar alat disajikan backend, bukan oleh Vite.
      '/uploads': 'http://backend:3100',
    },
  },
})
