import { describe, expect, it } from 'vitest'
import { buildSearchUrl, SITES } from './site-urls'

describe('site-urls', () => {
  it('has all 8 supported sites defined', () => {
    expect(SITES.length).toBe(8)
    const siteIds = SITES.map((s) => s.id)
    expect(siteIds).toContain('swiggy')
    expect(siteIds).toContain('zomato')
    expect(siteIds).toContain('google_flights')
    expect(siteIds).toContain('skyscanner')
    expect(siteIds).toContain('ixigo_trains')
    expect(siteIds).toContain('redbus')
    expect(siteIds).toContain('booking')
    expect(siteIds).toContain('makemytrip_hotels')
  })

  it('builds pre-filled Swiggy search URL with city', () => {
    const res = buildSearchUrl({ site: 'swiggy', query: 'biryani', city: 'Pune' })
    expect(res.prefilled).toBe(true)
    expect(res.url).toBe('https://www.swiggy.com/city/pune/search?query=biryani')
  })

  it('builds pre-filled Zomato search URL', () => {
    const res = buildSearchUrl({ site: 'zomato', query: 'pizza', city: 'Mumbai' })
    expect(res.prefilled).toBe(true)
    expect(res.url).toBe('https://www.zomato.com/mumbai/delivery?q=pizza')
  })

  it('builds Google Flights URL with query', () => {
    const res = buildSearchUrl({ site: 'google_flights', from: 'Pune', to: 'Goa', date: '2026-11-15' })
    expect(res.prefilled).toBe(true)
    expect(res.url).toContain('https://www.google.com/travel/flights?q=')
    expect(res.url).toContain('Pune')
    expect(res.url).toContain('Goa')
  })

  it('builds Skyscanner URL with airport codes', () => {
    const res = buildSearchUrl({ site: 'skyscanner', from: 'Pune', to: 'Goa', date: '2026-11-15' })
    expect(res.prefilled).toBe(true)
    expect(res.url).toContain('pnq/goi/261115')
  })

  it('builds ixigo trains URL with railway codes', () => {
    const res = buildSearchUrl({ site: 'ixigo_trains', from: 'Pune', to: 'Goa', date: '2026-11-15' })
    expect(res.prefilled).toBe(true)
    expect(res.url).toContain('PUNE-to-MAO?date=15112026')
  })

  it('builds redBus URL with formatted date', () => {
    const res = buildSearchUrl({ site: 'redbus', from: 'Pune', to: 'Goa', date: '2026-11-15' })
    expect(res.prefilled).toBe(true)
    expect(res.url).toContain('Pune-to-Goa?date=15-Nov-2026')
  })

  it('builds Booking.com hotels URL', () => {
    const res = buildSearchUrl({
      site: 'booking',
      city: 'Goa',
      checkIn: '2026-11-15',
      checkOut: '2026-11-18',
      guests: 2
    })
    expect(res.prefilled).toBe(true)
    expect(res.url).toContain('booking.com/searchresults.html')
    expect(res.url).toContain('ss=Goa')
    expect(res.url).toContain('checkin=2026-11-15')
    expect(res.url).toContain('checkout=2026-11-18')
    expect(res.url).toContain('group_adults=2')
  })
})
