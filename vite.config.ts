import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: true,
    port: 5174,
    strictPort: true,
  },
  preview: {
    allowedHosts: true,
    port: 4174,
    strictPort: true,
  },
})
