import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AccountRow } from '@/components/accounts/AccountRow'
import { ChangeList } from '@/components/compare/ChangeList'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { normalizeUsername, usernameFromProfileUrl } from '@/services/instagram/dataNormalizer'
import type { AccountEntry } from '@/types'

/**
 * Imported usernames are untrusted. Even if a hostile value reached the UI
 * (e.g. from a tampered IndexedDB record), it must render as plain text and
 * profile links must stay on instagram.com.
 */
const HOSTILE = [
  '<img src=x onerror="window.__xss=1">',
  'javascript:alert(1)',
  '"><script>window.__xss=1</script>',
  '../../evil.example.com',
]

const hostileAccounts: AccountEntry[] = HOSTILE.map((value) => ({ username: value, displayUsername: value, timestamp: null }))

describe('rendering untrusted usernames', () => {
  it('renders hostile usernames as text without creating elements', () => {
    render(<ChangeList title="Hostile" description="" accounts={hostileAccounts} tone="neutral" emptyText="" />)
    expect(document.querySelector('img, script')).toBeNull()
    for (const value of HOSTILE) expect(screen.getByText(`@${value}`)).toBeInTheDocument()
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined()
  })

  it('keeps profile links on instagram.com and opens them safely', () => {
    render(
      <ToastProvider>
        <ul>
          {hostileAccounts.map((account) => (
            <AccountRow key={account.username} account={account} timestampLabel="Followed" />
          ))}
        </ul>
      </ToastProvider>,
    )
    const links = screen.getAllByRole('link')
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      const href = link.getAttribute('href') ?? ''
      expect(new URL(href).origin).toBe('https://www.instagram.com')
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
  })

  it('rejects hostile values at import time', () => {
    for (const value of HOSTILE) {
      expect(normalizeUsername(value)).toBeNull()
      expect(usernameFromProfileUrl(value)).toBeNull()
    }
    expect(usernameFromProfileUrl('https://evil.example.com/sample_user')).toBeNull()
  })
})
