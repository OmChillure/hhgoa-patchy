import { spawn } from 'node:child_process'
import { findBinary } from '../providers/find-binary'

function launchDetached(binaryPath: string, args: string[]): void {
  const environment = { ...process.env }
  delete environment.ELECTRON_RUN_AS_NODE
  const child = spawn(binaryPath, args, { detached: true, stdio: 'ignore', env: environment })
  child.unref()
}

/** Linux terminals in order of preference, with how each one runs a command. */
const linuxTerminals: { binary: string; argsFor: (shellScript: string) => string[] }[] = [
  { binary: 'gnome-terminal', argsFor: (script) => ['--', 'bash', '-lc', script] },
  { binary: 'konsole', argsFor: (script) => ['-e', 'bash', '-lc', script] },
  { binary: 'xfce4-terminal', argsFor: (script) => ['-x', 'bash', '-lc', script] },
  { binary: 'kitty', argsFor: (script) => ['bash', '-lc', script] },
  { binary: 'alacritty', argsFor: (script) => ['-e', 'bash', '-lc', script] },
  { binary: 'x-terminal-emulator', argsFor: (script) => ['-e', 'bash', '-lc', script] },
  { binary: 'xterm', argsFor: (script) => ['-e', 'bash', '-lc', script] }
]

/**
 * Opens the user's terminal running a command, so installs and browser logins happen in the
 * official CLI where the user can see and answer every prompt. The window stays open at the end.
 */
export function openInTerminal(commandLine: string): void {
  if (process.platform === 'win32') {
    const quotedForPowerShell = commandLine.replace(/'/g, "''")
    launchDetached('powershell.exe', [
      '-NoProfile',
      '-Command',
      `Start-Process powershell -ArgumentList '-NoExit','-Command','${quotedForPowerShell}'`
    ])
    return
  }

  if (process.platform === 'darwin') {
    const quotedForAppleScript = commandLine.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    launchDetached('osascript', [
      '-e', `tell application "Terminal" to do script "${quotedForAppleScript}"`,
      '-e', 'tell application "Terminal" to activate'
    ])
    return
  }

  const shellScript = `${commandLine}; echo; read -n 1 -s -r -p "Done. Press any key to close this window."`
  for (const terminal of linuxTerminals) {
    const binaryPath = findBinary(terminal.binary)
    if (binaryPath) {
      launchDetached(binaryPath, terminal.argsFor(shellScript))
      return
    }
  }
  throw new Error(`No terminal app found. Run this yourself: ${commandLine}`)
}
