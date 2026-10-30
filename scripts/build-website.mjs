import { execSync } from 'node:child_process'
import { existsSync, cpSync, mkdirSync } from 'node:fs'

console.log('Building Patchy website...')
execSync('npm --prefix website install', { stdio: 'inherit' })
execSync('npm --prefix website run build', { stdio: 'inherit' })

if (existsSync('website/dist')) {
  mkdirSync('dist', { recursive: true })
  cpSync('website/dist', 'dist', { recursive: true })
  console.log('Successfully copied website/dist to root dist/')
}

