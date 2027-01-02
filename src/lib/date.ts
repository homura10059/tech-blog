import { differenceInYears, format, isValid, parseISO } from 'date-fns'

export const formatPostDate = (
  date: string | null | undefined,
  fallback = '未公開'
): string => {
  if (!date) return fallback
  const parsed = parseISO(date)
  if (!isValid(parsed)) return fallback
  return format(parsed, 'yyyy-MM-dd')
}

export const getYearsSincePostDate = (
  date: string | null | undefined,
  now: Date = new Date()
): number => {
  if (!date) return 0
  const parsed = parseISO(date)
  if (!isValid(parsed)) return 0
  return differenceInYears(now, parsed)
}
