// The period a whole dashboard is looked at for: chosen in the bar above it, kept in a cookie of the browser, and
// heeded by every figure and chart that names no period of its own.

/** The cookie it is kept in: a period by name, or `custom:2026-01-01:2026-03-31` with either day left out. */
export const RANGE = 'widgets-range'

/** The periods the bar offers, of those there are: what has a beginning, and any time. */
export const RANGES = ['all', 'today', 'week', 'month', 'quarter', 'year', 'lastMonth', 'lastYear', 'last7', 'last30', 'last90', 'last12', 'custom'] as const
export type RangePeriod = (typeof RANGES)[number]

export interface Range { period: RangePeriod; from?: string; to?: string }

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** What a cookie header has of it: nothing where there is none, where it is any time, or where it is not one of ours. */
export const rangeIn = (cookies: string | null | undefined): Range | undefined => {
  const found = (cookies ?? '').split(';').map(one => one.trim()).find(one => one.startsWith(`${RANGE}=`))
  if (!found) return undefined
  let value = ''
  try {
    value = decodeURIComponent(found.slice(RANGE.length + 1))
  } catch {
    return undefined
  }
  const [period, from = '', to = ''] = value.split(':')
  if (period === 'all' || !(RANGES as readonly string[]).includes(period)) return undefined
  if (period !== 'custom') return { period: period as RangePeriod }
  const days = { ...(DAY.test(from) ? { from } : {}), ...(DAY.test(to) ? { to } : {}) }
  return days.from || days.to ? { period: 'custom', ...days } : undefined
}

/** As it is written into the cookie. */
export const rangeAs = ({ period, from, to }: Range): string => (period === 'custom' ? `custom:${from ?? ''}:${to ?? ''}` : period)
