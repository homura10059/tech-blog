import { expect, test } from 'vitest'

import { formatPostDate, getYearsSincePostDate } from './date'

test('formatPostDate formats valid ISO dates', () => {
  expect(formatPostDate('2026-03-28T12:00:00.000Z')).toBe('2026-03-28')
  expect(formatPostDate('2024-01-08')).toBe('2024-01-08')
})

test('formatPostDate returns fallback for empty or invalid dates', () => {
  expect(formatPostDate('')).toBe('未公開')
  expect(formatPostDate(undefined)).toBe('未公開')
  expect(formatPostDate(null)).toBe('未公開')
  expect(formatPostDate('not-a-date')).toBe('未公開')
})

test('getYearsSincePostDate computes difference safely', () => {
  const now = new Date('2027-01-02T00:00:00.000Z')
  expect(getYearsSincePostDate('2024-01-01T00:00:00.000Z', now)).toBe(3)
  expect(getYearsSincePostDate('', now)).toBe(0)
  expect(getYearsSincePostDate(undefined, now)).toBe(0)
  expect(getYearsSincePostDate('invalid-date', now)).toBe(0)
})
