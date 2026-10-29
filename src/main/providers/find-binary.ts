import { existsSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

const isWindows = process.platform === 'win32'

/**
 * Folders CLIs are commonly installed into. Needed because Patchy started from the app menu
 * doesn't get the PATH additions from the user's shell profile (nvm, ~/.local/bin, ...).
 */
function commonInstallFolders(): string[] {
  const home = homedir()
  if (isWindows) {
    const appData = process.env.APPDATA ?? join(home, 'AppData', 'Roaming')
    const localAppData = process.env.LOCALAPPDATA ?? join(home, 'AppData', 'Local')
    return [join(appData, 'npm'), join(home, '.local', 'bin'), join(localAppData, 'Programs')]
  }

  const folders = [
    join(home, '.local', 'bin'),
    join(home, '.npm-global', 'bin'),
    join(home, '.bun', 'bin'),
    '/usr/local/bin',
    '/opt/homebrew/bin',
    '/usr/bin'
  ]

  // nvm keeps one bin folder per Node version; prefer the newest.
  const nvmVersionsFolder = join(home, '.nvm', 'versions', 'node')
  if (existsSync(nvmVersionsFolder)) {
    const versionFolders = readdirSync(nvmVersionsFolder)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      .map((version) => join(nvmVersionsFolder, version, 'bin'))
    folders.push(...versionFolders)
  }
  return folders
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

/** Absolute path of a CLI, or null if it isn't installed anywhere Patchy knows to look. */
export function findBinary(binaryName: string, extraCandidatePaths: string[] = []): string | null {
  const pathFolders = (process.env.PATH ?? '').split(delimiter).filter(Boolean)
  const extensions = isWindows ? ['.exe', '.cmd', '.bat', ''] : ['']

  for (const candidatePath of extraCandidatePaths) {
    for (const extension of extensions) {
      if (isFile(candidatePath + extension)) return candidatePath + extension
    }
  }

  for (const folder of [...pathFolders, ...commonInstallFolders()]) {
    for (const extension of extensions) {
      const candidatePath = join(folder, binaryName + extension)
      if (isFile(candidatePath)) return candidatePath
    }
  }
  return null
}
