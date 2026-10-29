import { spawn } from 'node:child_process'

const args = ['electron-vite', 'dev']
if (process.platform === 'linux') {
  args.push('--', '--ozone-platform=x11')
}

const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const child = spawn(cmd, args, { stdio: 'inherit', shell: true })
child.on('exit', (code) => process.exit(code ?? 0))
