export type SiteSearch =
  | { site: 'swiggy' | 'zomato'; query: string; city?: string }
  | { site: 'google_flights' | 'skyscanner' | 'ixigo_trains' | 'redbus'; from: string; to: string; date: string; passengers?: number }
  | { site: 'booking' | 'makemytrip_hotels'; city: string; checkIn: string; checkOut: string; guests?: number }

export type SiteInfo = {
  id: SiteSearch['site']
  label: string
  category: 'food' | 'flights' | 'trains' | 'buses' | 'hotels'
}

export type ItineraryItem = {
  time?: string
  text: string
  link?: string
}

export type ItineraryDay = {
  day: number
  date?: string
  items: ItineraryItem[]
}

export type Itinerary = {
  title: string
  days: ItineraryDay[]
}

export type ActionDetail = {
  actionId: string
  type: 'open_tabs' | 'show_itinerary'
  reason: string
  searches?: SiteSearch[]
  itinerary?: Itinerary
}
