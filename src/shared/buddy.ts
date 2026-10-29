import type { OverlayDrawing } from './drawing'

export type BuddyState = 'idle' | 'listening' | 'thinking' | 'speaking'

/**
 * `follow`: the buddy trails the mouse cursor (X11, Windows, macOS).
 * `docked`: the buddy sits in the bottom-right corner, used on Wayland where apps can't read the cursor.
 */
export type BuddyMode = 'follow' | 'docked'

export type BuddyUpdate = {
  state: BuddyState
  mode: BuddyMode
  /** Speech bubble text while speaking. */
  text?: string
  /** Hidden while a screenshot is taken so the buddy isn't in it. */
  hidden: boolean
  /** Shapes drawn so far in the current lesson. */
  drawing?: OverlayDrawing
}

/** Cursor position relative to the overlay window's top-left corner. */
export type BuddyCursorPosition = {
  x: number
  y: number
}
