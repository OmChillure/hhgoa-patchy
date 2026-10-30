import { app } from 'electron'
import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { logInfo, logWarn } from '../events'

/** patchy://… links from the website open (or focus) this app. */
export const URL_SCHEME = 'patchy'

const LINUX_HANDLER_FILE = 'patchy-url-handler.desktop'

function quoteForDesktopEntry(value: string): string {
  return `"${value.replace(/(["`$\\])/g, '\\$1')}"`
}

function runQuietly(command: string, args: string[]): Promise<void> {
  return new Promise((resolvePromise, reject) =>
    execFile(command, args, (error) => (error ? reject(error) : resolvePromise()))
  )
}

/**
 * Linux has no API for this: browsers ask xdg-open, which looks for a .desktop file that lists
 * x-scheme-handler/patchy. Rewritten on every start so it always points at the copy that's running.
 */
async function registerOnLinux(): Promise<void> {
  const commandParts = app.isPackaged
    ? [process.env.APPIMAGE ?? process.execPath]
    : [process.execPath, app.getAppPath()] // dev: the Electron binary + this project
  // Same XWayland switch as `npm run dev` and the packaged relaunch (see index.ts).
  const execLine = [...commandParts.map(quoteForDesktopEntry), '--ozone-platform=x11', '%u'].join(' ')

  const applicationsFolder = join(homedir(), '.local', 'share', 'applications')
  const entry = [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Patchy',
    'Comment=Opens Patchy from patchy:// links',
    `Exec=${execLine}`,
    'Terminal=false',
    'NoDisplay=true',
    `MimeType=x-scheme-handler/${URL_SCHEME};`,
    ''
  ].join('\n')

  await mkdir(applicationsFolder, { recursive: true })
  await writeFile(join(applicationsFolder, LINUX_HANDLER_FILE), entry, 'utf8')
  await runQuietly('xdg-mime', ['default', LINUX_HANDLER_FILE, `x-scheme-handler/${URL_SCHEME}`])
}

export async function registerUrlScheme(): Promise<void> {
  try {
    if (process.platform === 'linux') {
      await registerOnLinux()
    } else if (process.defaultApp && process.argv[1]) {
      // Dev on Windows/macOS: Electron must be told which project to start.
      app.setAsDefaultProtocolClient(URL_SCHEME, process.execPath, [resolve(process.argv[1])])
    } else {
      app.setAsDefaultProtocolClient(URL_SCHEME)
    }
    logInfo(`Registered ${URL_SCHEME}:// links so the website can open Patchy`)
  } catch (error) {
    logWarn(`Couldn't register ${URL_SCHEME}:// links; "Open Patchy" on the website won't work`, { error: String(error) })
  }
}

/** Linux and Windows pass the link as a command-line argument (on start or to the running copy). */
export function findSchemeUrl(argv: string[]): string | undefined {
  return argv.find((argument) => argument.startsWith(`${URL_SCHEME}://`))
}
