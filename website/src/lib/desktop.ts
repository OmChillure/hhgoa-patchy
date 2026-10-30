/** Optional download link for the desktop app; buttons are hidden when it isn't set. */
export const downloadUrl = import.meta.env.VITE_PATCHY_DOWNLOAD_URL ?? ''

/**
 * Opens (or focuses) the Patchy desktop app. If it's signed out, it starts "Sign in with browser" and sends
 * the user to /connect. Only the email travels in this link, never a session.
 */
export function desktopSignInLink(email?: string): string {
  return email ? `patchy://sign-in?email=${encodeURIComponent(email)}` : 'patchy://open'
}
