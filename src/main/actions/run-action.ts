import { clipboard, shell } from 'electron'
import type { ActionRunResult, PatchyAction } from '../../shared/actions'
import { buildSiteSearchUrl, siteLabel } from './site-search'

/** Patchy only ever opens web pages, never local files or other URL schemes. */
function isWebUrl(url: string): boolean {
  try {
    const protocol = new URL(url).protocol
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

/** The URL an action opens, if it opens one. Used for running and for showing on the approval card. */
export function urlForAction(action: PatchyAction): string | null {
  switch (action.type) {
    case 'open_url':
      return action.url && isWebUrl(action.url) ? action.url : null
    case 'web_search':
      return buildSiteSearchUrl(action.site ?? 'google', action.query ?? '')
    case 'site_search':
      return buildSiteSearchUrl(action.site, action.query ?? '')
    default:
      return null
  }
}

/** Runs one approved action in the user's own browser / clipboard. */
export async function runAction(action: PatchyAction, onShowPlan: () => void): Promise<ActionRunResult> {
  const result = (ok: boolean, message: string): ActionRunResult => ({ actionId: action.id, ok, message })

  try {
    switch (action.type) {
      case 'open_url':
      case 'web_search':
      case 'site_search': {
        const url = urlForAction(action)
        if (!url) return result(false, 'No valid web address to open.')
        await shell.openExternal(url)
        return result(true, action.type === 'open_url' ? `Opened ${new URL(url).hostname}` : `Searched ${siteLabel(action.site)}`)
      }
      case 'show_plan':
        onShowPlan()
        return result(true, `Plan ready: ${action.plan?.title ?? action.title}`)
      case 'copy_text':
        clipboard.writeText(action.text ?? '')
        return result(true, 'Copied to your clipboard')
    }
  } catch (error) {
    return result(false, error instanceof Error ? error.message : String(error))
  }
}
