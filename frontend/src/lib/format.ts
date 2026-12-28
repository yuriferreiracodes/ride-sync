const METERS_PER_MILE = 1609.344
const FEET_PER_METER = 3.28084

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatMoney(cents: number) {
  return dollars.format(cents / 100)
}

export function formatMinutes(seconds: number) {
  return `${Math.max(1, Math.ceil(seconds / 60))} min`
}

export function formatDistance(meters: number) {
  const miles = meters / METERS_PER_MILE
  if (miles >= 0.1) return `${miles.toFixed(1)} mi`
  return `${Math.round((meters * FEET_PER_METER) / 10) * 10} ft`
}

export function formatTime(epochSeconds: number) {
  return new Date(epochSeconds * 1000).toLocaleTimeString('en-GB')
}
