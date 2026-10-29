/**
 * Turns "search <query> on <site>" into a URL. A small built-in list for now; FEATURES.md #1 (site
 * registry) replaces `buildSiteSearchUrl` with tested, pre-filled builders for more sites.
 * Unknown sites fall back to a Google search limited to that site, so every request still works.
 */

type SiteTemplate = { label: string; domain: string; searchUrl: (query: string) => string }

const encode = encodeURIComponent

const SITE_TEMPLATES: Record<string, SiteTemplate> = {
  google: { label: 'Google', domain: 'google.com', searchUrl: (q) => `https://www.google.com/search?q=${encode(q)}` },
  google_flights: {
    label: 'Google Flights',
    domain: 'google.com/travel/flights',
    searchUrl: (q) => `https://www.google.com/travel/flights?q=${encode(q)}`
  },
  google_maps: { label: 'Google Maps', domain: 'google.com/maps', searchUrl: (q) => `https://www.google.com/maps/search/${encode(q)}` },
  youtube: { label: 'YouTube', domain: 'youtube.com', searchUrl: (q) => `https://www.youtube.com/results?search_query=${encode(q)}` },
  booking: { label: 'Booking.com', domain: 'booking.com', searchUrl: (q) => `https://www.booking.com/searchresults.html?ss=${encode(q)}` },
  amazon: { label: 'Amazon', domain: 'amazon.in', searchUrl: (q) => `https://www.amazon.in/s?k=${encode(q)}` },
  flipkart: { label: 'Flipkart', domain: 'flipkart.com', searchUrl: (q) => `https://www.flipkart.com/search?q=${encode(q)}` },
  swiggy: { label: 'Swiggy', domain: 'swiggy.com', searchUrl: (q) => `https://www.swiggy.com/search?query=${encode(q)}` },
  github: { label: 'GitHub', domain: 'github.com', searchUrl: (q) => `https://github.com/search?q=${encode(q)}` },
  stackoverflow: { label: 'Stack Overflow', domain: 'stackoverflow.com', searchUrl: (q) => `https://stackoverflow.com/search?q=${encode(q)}` },
  wikipedia: { label: 'Wikipedia', domain: 'wikipedia.org', searchUrl: (q) => `https://en.wikipedia.org/w/index.php?search=${encode(q)}` },
  reddit: { label: 'Reddit', domain: 'reddit.com', searchUrl: (q) => `https://www.reddit.com/search/?q=${encode(q)}` }
}

/** Sites the model should know by id (no reliable search link yet: searched through Google). */
const KNOWN_DOMAINS: Record<string, { label: string; domain: string }> = {
  skyscanner: { label: 'Skyscanner', domain: 'skyscanner.co.in' },
  ixigo_trains: { label: 'ixigo Trains', domain: 'ixigo.com/trains' },
  redbus: { label: 'redBus', domain: 'redbus.in' },
  makemytrip: { label: 'MakeMyTrip', domain: 'makemytrip.com' },
  zomato: { label: 'Zomato', domain: 'zomato.com' },
  bookmyshow: { label: 'BookMyShow', domain: 'in.bookmyshow.com' }
}

export const KNOWN_SITE_IDS = [...Object.keys(SITE_TEMPLATES), ...Object.keys(KNOWN_DOMAINS)]

function normalizeSite(site: string): string {
  return site.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '')
}

export function siteLabel(site: string | undefined): string {
  if (!site) return 'Google'
  const id = normalizeSite(site)
  return SITE_TEMPLATES[id]?.label ?? KNOWN_DOMAINS[id]?.label ?? id
}

export function buildSiteSearchUrl(site: string | undefined, query: string): string {
  const id = normalizeSite(site ?? 'google')
  const template = SITE_TEMPLATES[id]
  if (template) return template.searchUrl(query)

  const domain = KNOWN_DOMAINS[id]?.domain ?? (id.includes('.') ? id : null)
  const googleQuery = domain ? `${query} site:${domain}` : `${query} ${id}`
  return SITE_TEMPLATES.google.searchUrl(googleQuery)
}
