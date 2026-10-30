import { execSync } from 'node:child_process'
import { existsSync, cpSync, mkdirSync } from 'node:fs'

const isWindows = process.platform === 'win32'
const npx = isWindows ? 'npx.cmd' : 'npx'

// Always build the website if website/ directory exists so dist/ is guaranteed
if (existsSync('website')) {
  console.log('Building Patchy website...')
  execSync('npm --prefix website install', { stdio: 'inherit', shell: true })
  execSync('npm --prefix website run build', { stdio: 'inherit', shell: true })
  if (existsSync('website/dist')) {
    mkdirSync('dist', { recursive: true })
    cpSync('website/dist', 'dist', { recursive: true })
    console.log('Copied website/dist to root dist/ successfully.')
  }
}

// Build Electron desktop app only outside Vercel/cloud build environments
if (!process.env.VERCEL && !process.env.NOW_BUILDER) {
  console.log('Building Electron desktop app...')
  execSync(`${npx} electron-vite build`, { stdio: 'inherit', shell: true })
}
