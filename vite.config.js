import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' para que el build funcione en cualquier carpeta o en GitHub Pages
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { chunkSizeWarningLimit: 900 },
})
