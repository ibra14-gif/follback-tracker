import { describe, expect, it } from 'vitest'
import { dedupeAccounts, normalizeTimestamp, normalizeUsername, usernameFromProfileUrl } from './dataNormalizer'

describe('normalizeUsername', () => {
  it('trims, lowercases and strips a leading @', () => {
    expect(normalizeUsername('  @Sample.User_1 ')).toBe('sample.user_1')
  })

  it.each([[''], ['has space'], ['emoji🙂'], ['a'.repeat(31)], [42], [null], ['../etc']])('rejects %s', (value) => {
    expect(normalizeUsername(value)).toBeNull()
  })
})

describe('usernameFromProfileUrl', () => {
  it.each([
    ['https://www.instagram.com/sample_user', 'sample_user'],
    ['https://www.instagram.com/sample_user/', 'sample_user'],
    ['https://www.instagram.com/_u/sample_user', 'sample_user'],
    ['https://instagram.com/Sample_User?igsh=abc', 'sample_user'],
  ])('extracts the username from %s', (href, expected) => {
    expect(usernameFromProfileUrl(href)).toBe(expected)
  })

  it.each([['https://example.com/sample_user'], ['javascript:alert(1)'], ['not a url'], [undefined]])(
    'rejects %s',
    (href) => {
      expect(usernameFromProfileUrl(href)).toBeNull()
    },
  )
})

describe('normalizeTimestamp', () => {
  it('converts seconds to milliseconds and rejects invalid values', () => {
    expect(normalizeTimestamp(1_700_000_000)).toBe(1_700_000_000_000)
    expect(normalizeTimestamp(1_700_000_000_000)).toBe(1_700_000_000_000)
    expect(normalizeTimestamp(0)).toBeNull()
    expect(normalizeTimestamp('1700000000')).toBeNull()
    expect(normalizeTimestamp(Number.NaN)).toBeNull()
  })
})

describe('dedupeAccounts', () => {
  it('keeps one entry per username with the earliest known date', () => {
    const account = (username: string, followedAt: number | null) => ({
      username,
      displayUsername: username,
      profileUrl: '',
      followedAt,
    })
    const result = dedupeAccounts([account('a', null), account('b', 5), account('a', 3), account('a', 9)])
    expect(result.duplicates).toBe(2)
    expect(result.accounts).toEqual([account('a', 3), account('b', 5)])
  })
})
