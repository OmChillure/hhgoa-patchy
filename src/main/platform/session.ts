/**
 * Which display session Patchy runs in. Matters on Linux: Wayland blocks global cursor
 * position, hotkeys and click-through overlays, so later steps switch to docked mode there.
 */
export type DisplaySessionType = 'x11' | 'wayland' | 'windows' | 'macos' | 'unknown'

export function detectDisplaySessionType(): DisplaySessionType {
  if (process.platform === 'win32') return 'windows'
  if (process.platform === 'darwin') return 'macos'

  const sessionType = (process.env.XDG_SESSION_TYPE ?? '').toLowerCase()
  if (sessionType === 'x11') return 'x11'
  if (sessionType === 'wayland' || process.env.WAYLAND_DISPLAY) return 'wayland'
  if (process.env.DISPLAY) return 'x11'
  return 'unknown'
}
