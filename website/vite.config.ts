import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // One .env at the repo root serves both the desktop app and this website.
  envDir: '..',
  server: { port: 3000, strictPort: true }, // 5173 is taken by the desktop app's dev server
  preview: { port: 3000 }
})
