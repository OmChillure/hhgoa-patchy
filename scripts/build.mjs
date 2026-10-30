import { execSync } from 'node:child_process'
import { existsSync, cpSync, mkdirSync } from 'node:fs'

const isWindows = process.platform === 'win32'
const npx = isWindows ? 'npx.cmd' : 'npx'

if (process.env.VERCEL) {
  console.log('Detected Vercel environment. Building Patchy website...')
  execSync('npm --prefix website install', { stdio: 'inherit', shell: true })
  execSync('npm --prefix website run build', { stdio: 'inherit', shell: true })
  if (existsSync('website/dist')) {
    mkdirSync('dist', { recursive: true })
    cpSync('website/dist', 'dist', { recursive: true })
    console.log('Copied website/dist to root dist/ for Vercel.')
  }
} else {
  execSync(`${npx} electron-vite build`, { stdio: 'inherit', shell: true })
}
