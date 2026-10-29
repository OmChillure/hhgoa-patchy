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
        // One HTML entry per window. The buddy overlay gets its own entry in build step 3.
        input: {
          dashboard: resolve(__dirname, 'src/renderer/dashboard.html')
        }
      }
    }
  }
})
