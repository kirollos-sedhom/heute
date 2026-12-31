/** Dates are plain "YYYY-MM-DD" strings in the phone's own time zone. */
const pad = (n: number) => String(n).padStart(2, '0')
const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** Noon, so that a clock change never moves the date. */
const parse = (date: string) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d, 12)
}

export const DAY_STARTS_AT = 4

/** The study day a moment belongs to: before 04:00 it is still yesterday. */
export function studyDate(now: Date): string {
  const d = new Date(now)
  if (d.getHours() < DAY_STARTS_AT) d.setDate(d.getDate() - 1)
  return fmt(d)
}

export function msToNextDay(now: Date): number {
  const next = new Date(now)
  if (next.getHours() >= DAY_STARTS_AT) next.setDate(next.getDate() + 1)
  next.setHours(DAY_STARTS_AT, 0, 0, 1)
  return next.getTime() - now.getTime()
}

export function addDays(date: string, days: number): string {
  const d = parse(date)
  d.setDate(d.getDate() + days)
  return fmt(d)
}

export const weekday = (date: string) => parse(date).getDay()

export const daysBetween = (from: string, to: string) =>
  Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000)

export const isDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && fmt(parse(v)) === v

export const longDate = (date: string) =>
  parse(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
