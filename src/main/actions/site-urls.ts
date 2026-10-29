import type { SiteInfo, SiteSearch } from '../../shared/actions'

export type { SiteInfo, SiteSearch }

export const SITES: SiteInfo[] = [
  { id: 'swiggy', label: 'Swiggy', category: 'food' },
  { id: 'zomato', label: 'Zomato', category: 'food' },
  { id: 'google_flights', label: 'Google Flights', category: 'flights' },
  { id: 'skyscanner', label: 'Skyscanner', category: 'flights' },
  { id: 'ixigo_trains', label: 'ixigo Trains', category: 'trains' },
  { id: 'redbus', label: 'redBus', category: 'buses' },
  { id: 'booking', label: 'Booking.com', category: 'hotels' },
  { id: 'makemytrip_hotels', label: 'MakeMyTrip Hotels', category: 'hotels' }
]

const AIRPORT_CODES: Record<string, string> = {
  pune: 'PNQ',
  goa: 'GOI',
  mumbai: 'BOM',
  bombay: 'BOM',
  delhi: 'DEL',
  'new delhi': 'DEL',
  bengaluru: 'BLR',
  bangalore: 'BLR',
  hyderabad: 'HYD',
  chennai: 'MAA',
  kolkata: 'CCU',
  calcutta: 'CCU',
  ahmedabad: 'AMD',
  jaipur: 'JAI',
  kochi: 'COK',
  cochin: 'COK'
}

const RAILWAY_CODES: Record<string, string> = {
  pune: 'PUNE',
  goa: 'MAO',
  madgaon: 'MAO',
  mumbai: 'CSTM',
  bombay: 'CSTM',
  delhi: 'NDLS',
  'new delhi': 'NDLS',
  bengaluru: 'SBC',
  bangalore: 'SBC',
  hyderabad: 'SC',
  secunderabad: 'SC',
  chennai: 'MAS',
  kolkata: 'HWH',
  howrah: 'HWH',
  ahmedabad: 'ADI',
  jaipur: 'JP'
}

function normalizeCity(name: string): string {
  return name.trim().toLowerCase()
}

function getAirportCode(cityOrCode: string): string {
  const norm = normalizeCity(cityOrCode)
  return AIRPORT_CODES[norm] ?? cityOrCode.trim().toUpperCase()
}

function getRailwayCode(cityOrCode: string): string {
  const norm = normalizeCity(cityOrCode)
  return RAILWAY_CODES[norm] ?? cityOrCode.trim().toUpperCase()
}

// Convert YYYY-MM-DD to DDMMYYYY
function toDDMMYYYY(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length === 3) return `${parts[2]}${parts[1]}${parts[0]}`
  return isoDate
}

// Convert YYYY-MM-DD to YYMMDD
function toYYMMDD(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length === 3) return `${parts[0].slice(2)}${parts[1]}${parts[2]}`
  return isoDate
}

// Convert YYYY-MM-DD to DD-MMM-YYYY (e.g. 15-Nov-2026)
function toDDMMMYYYY(isoDate: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const parts = isoDate.split('-')
  if (parts.length === 3) {
    const monthIdx = parseInt(parts[1], 10) - 1
    const mmm = months[monthIdx] ?? parts[1]
    return `${parts[2]}-${mmm}-${parts[0]}`
  }
  return isoDate
}

/**
 * Returns a URL that opens the site's search/results page with prefilled parameters,
 * or the home page fallback.
 *
 * Desktop notes:
 * - Swiggy & Zomato allow web browsing, adding food to cart, and checkout on desktop.
 * - Tested 2026-10-29.
 */
export function buildSearchUrl(search: SiteSearch): { url: string; prefilled: boolean } {
  switch (search.site) {
    case 'swiggy': {
      // Swiggy web search: tested 2026-10-29
      const q = encodeURIComponent(search.query.trim())
      if (!q) return { url: 'https://www.swiggy.com', prefilled: false }
      const city = search.city ? encodeURIComponent(search.city.trim().toLowerCase()) : ''
      const url = city
        ? `https://www.swiggy.com/city/${city}/search?query=${q}`
        : `https://www.swiggy.com/search?query=${q}`
      return { url, prefilled: true }
    }

    case 'zomato': {
      // Zomato web search: tested 2026-10-29
      const q = encodeURIComponent(search.query.trim())
      if (!q) return { url: 'https://www.zomato.com', prefilled: false }
      const city = search.city ? encodeURIComponent(search.city.trim().toLowerCase()) : 'india'
      const url = `https://www.zomato.com/${city}/delivery?q=${q}`
      return { url, prefilled: true }
    }

    case 'google_flights': {
      // Google Flights query URL: tested 2026-10-29
      const from = search.from.trim()
      const to = search.to.trim()
      const date = search.date.trim()
      if (!from || !to) return { url: 'https://www.google.com/travel/flights', prefilled: false }
      const q = encodeURIComponent(`Flights to ${to} from ${from} on ${date}`)
      const pax = search.passengers && search.passengers > 1 ? `&num_passengers=${search.passengers}` : ''
      return { url: `https://www.google.com/travel/flights?q=${q}${pax}`, prefilled: true }
    }

    case 'skyscanner': {
      // Skyscanner flights URL: tested 2026-10-29
      const fromCode = getAirportCode(search.from)
      const toCode = getAirportCode(search.to)
      const dateStr = toYYMMDD(search.date.trim())
      if (!fromCode || !toCode) return { url: 'https://www.skyscanner.co.in', prefilled: false }
      const pax = search.passengers && search.passengers > 1 ? `?adults=${search.passengers}` : ''
      const url = `https://www.skyscanner.co.in/transport/flights/${fromCode.toLowerCase()}/${toCode.toLowerCase()}/${dateStr}/${pax}`
      return { url, prefilled: true }
    }

    case 'ixigo_trains': {
      // ixigo trains URL: tested 2026-10-29
      const fromStn = getRailwayCode(search.from)
      const toStn = getRailwayCode(search.to)
      const dateStr = toDDMMYYYY(search.date.trim())
      if (!fromStn || !toStn) return { url: 'https://www.ixigo.com/trains', prefilled: false }
      const url = `https://www.ixigo.com/trains/${fromStn}-to-${toStn}?date=${dateStr}`
      return { url, prefilled: true }
    }

    case 'redbus': {
      // redBus bus search: tested 2026-10-29
      const from = search.from.trim()
      const to = search.to.trim()
      const dateStr = toDDMMMYYYY(search.date.trim())
      if (!from || !to) return { url: 'https://www.redbus.in', prefilled: false }
      const url = `https://www.redbus.in/bus-tickets/${encodeURIComponent(from)}-to-${encodeURIComponent(to)}?date=${dateStr}`
      return { url, prefilled: true }
    }

    case 'booking': {
      // Booking.com hotels: tested 2026-10-29
      const city = encodeURIComponent(search.city.trim())
      if (!city) return { url: 'https://www.booking.com', prefilled: false }
      const guests = search.guests ?? 2
      const url = `https://www.booking.com/searchresults.html?ss=${city}&checkin=${search.checkIn}&checkout=${search.checkOut}&group_adults=${guests}&no_rooms=1`
      return { url, prefilled: true }
    }

    case 'makemytrip_hotels': {
      // MakeMyTrip hotels: tested 2026-10-29
      const city = encodeURIComponent(search.city.trim())
      if (!city) return { url: 'https://www.makemytrip.com/hotels/', prefilled: false }
      const guests = search.guests ?? 2
      const url = `https://www.makemytrip.com/hotels/hotel-listing/?city=${city}&checkin=${search.checkIn}&checkout=${search.checkOut}&roomStayQualifier=${guests}e0e`
      return { url, prefilled: true }
    }

    default:
      return { url: 'https://www.google.com', prefilled: false }
  }
}
