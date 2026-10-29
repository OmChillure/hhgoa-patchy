import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        // One HTML entry per window.
        input: {
          dashboard: resolve(__dirname, 'src/renderer/dashboard.html'),
          overlay: resolve(__dirname, 'src/renderer/overlay.html'),
          popup: resolve(__dirname, 'src/renderer/popup.html'),
          approval: resolve(__dirname, 'src/renderer/approval.html')
        }
      }
    }
  }
})
