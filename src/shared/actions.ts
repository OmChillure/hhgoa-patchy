/**
 * General building blocks the model combines into workflows ("plan a trip and order dinner",
 * "find a React tutorial", "draft a reply"). Every workflow waits for the user's approval.
 */
export const ACTION_TYPES = ['open_url', 'web_search', 'site_search', 'show_plan', 'copy_text'] as const

export type ActionType = (typeof ACTION_TYPES)[number]

export type PlanSection = { heading: string; items: string[] }
export type Plan = { title: string; sections: PlanSection[] }

export type PatchyAction = {
  id: string
  type: ActionType
  /** Short description shown on the approval card, e.g. "Search flights Pune → Goa, Sat 15 Nov". */
  title: string
  /** open_url: the page to open. */
  url?: string
  /** web_search / site_search: what to search for. */
  query?: string
  /** site_search: a known site id (e.g. "google_flights", "swiggy") or any domain ("ikea.com"). */
  site?: string
  /** show_plan: an itinerary, checklist, schedule... */
  plan?: Plan
  /** copy_text: text to put on the clipboard (a drafted email, message...). */
  text?: string
}

export type ActionWorkflow = {
  workflowId: string
  /** The question that led to it, shown at the top of the approval card. */
  request: string
  actions: PatchyAction[]
}

export type ActionRunResult = { actionId: string; ok: boolean; message: string }
