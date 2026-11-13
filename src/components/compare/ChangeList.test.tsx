import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { AccountEntry } from '@/types'
import { ChangeList } from './ChangeList'

/** Synthetic accounts: sample_0 … sample_{count-1}. */
function makeAccounts(count: number, prefix = 'sample'): AccountEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    username: `${prefix}_${i}`,
    displayUsername: `${prefix}_${i}`,
    timestamp: null,
  }))
}

const LARGE = makeAccounts(55_000)

function renderList(accounts: AccountEntry[]) {
  return render(<ChangeList title="Lost followers" description="Synthetic" accounts={accounts} tone="danger" emptyText="Nothing here." />)
}

const items = () => within(screen.getByRole('list', { name: 'Lost followers' })).getAllByRole('listitem')
const names = () => items().map((li) => li.textContent?.replace('@', '').slice(1))
const pageNav = () => screen.getByRole('navigation', { name: 'Lost followers pages' })

describe('ChangeList — pagination with 55,000 accounts', () => {
  it('shows a short preview, then one page of 50 when expanded', async () => {
    const user = userEvent.setup()
    renderList(LARGE)
    expect(items()).toHaveLength(6)

    const start = performance.now()
    await user.click(screen.getByRole('button', { name: 'Show all 55,000' }))
    const elapsed = performance.now() - start

    // Only the current page is rendered, never the hidden 54,950 accounts.
    expect(items()).toHaveLength(50)
    expect(document.querySelectorAll('li')).toHaveLength(50)
    expect(within(pageNav()).getByText(/Page/)).toHaveTextContent('Page 1 of 1,100')
    expect(elapsed).toBeLessThan(1500)
  })

  it('moves between pages with Previous and Next', async () => {
    const user = userEvent.setup()
    renderList(LARGE)
    await user.click(screen.getByRole('button', { name: 'Show all 55,000' }))

    const previous = within(pageNav()).getByRole('button', { name: 'Previous page' })
    const next = within(pageNav()).getByRole('button', { name: 'Next page' })
    expect(previous).toBeDisabled()

    await user.click(next)
    expect(names()[0]).toBe('sample_50')
    expect(names().at(-1)).toBe('sample_99')
    expect(pageNav()).toHaveTextContent('Page 2 of 1,100')
    expect(previous).toBeEnabled()

    await user.click(previous)
    expect(names()[0]).toBe('sample_0')
  })

  it('disables Next on the last page', async () => {
    const user = userEvent.setup()
    renderList(makeAccounts(120))
    await user.click(screen.getByRole('button', { name: 'Show all 120' }))
    await user.click(within(pageNav()).getByRole('button', { name: 'Next page' }))
    await user.click(within(pageNav()).getByRole('button', { name: 'Next page' }))
    expect(pageNav()).toHaveTextContent('Page 3 of 3')
    expect(items()).toHaveLength(20)
    expect(within(pageNav()).getByRole('button', { name: 'Next page' })).toBeDisabled()
  })

  it('collapses back to the preview with "Show less"', async () => {
    const user = userEvent.setup()
    renderList(LARGE)
    await user.click(screen.getByRole('button', { name: 'Show all 55,000' }))
    await user.click(screen.getByRole('button', { name: 'Show less' }))
    expect(items()).toHaveLength(6)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})

describe('ChangeList — search with pagination', () => {
  it('filters across all pages and resets to page 1', async () => {
    const user = userEvent.setup()
    renderList(LARGE)
    await user.click(screen.getByRole('button', { name: 'Show all 55,000' }))
    await user.click(within(pageNav()).getByRole('button', { name: 'Next page' }))
    await user.click(within(pageNav()).getByRole('button', { name: 'Next page' }))
    expect(pageNav()).toHaveTextContent('Page 3 of 1,100')

    // Matches sample_4321 plus sample_43210 … sample_43219 (11 accounts, one page).
    await user.type(screen.getByRole('searchbox', { name: 'Search Lost followers' }), '@SAMPLE_4321')
    expect(names()).toHaveLength(11)
    expect(names()[0]).toBe('sample_4321')
    expect(screen.queryByRole('navigation', { name: 'Lost followers pages' })).not.toBeInTheDocument()

    // A broader search spans several pages and starts on page 1.
    await user.clear(screen.getByRole('searchbox', { name: 'Search Lost followers' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search Lost followers' }), 'sample_1')
    expect(pageNav()).toHaveTextContent('Page 1 of')
    expect(items()).toHaveLength(50)
  })

  it('shows a message when the search has no results', async () => {
    const user = userEvent.setup()
    renderList(LARGE)
    await user.click(screen.getByRole('button', { name: 'Show all 55,000' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search Lost followers' }), 'nobody_here')
    expect(screen.getByRole('status')).toHaveTextContent('No accounts match “nobody_here”.')
    expect(screen.queryByRole('list', { name: 'Lost followers' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Lost followers pages' })).not.toBeInTheDocument()
  })

  it('resets to page 1 when the account list changes (e.g. other snapshots selected)', async () => {
    const user = userEvent.setup()
    const { rerender } = renderList(LARGE)
    await user.click(screen.getByRole('button', { name: 'Show all 55,000' }))
    await user.click(within(pageNav()).getByRole('button', { name: 'Next page' }))
    expect(pageNav()).toHaveTextContent('Page 2 of 1,100')

    rerender(
      <ChangeList title="Lost followers" description="Synthetic" accounts={makeAccounts(300, 'other')} tone="danger" emptyText="Nothing here." />,
    )
    expect(pageNav()).toHaveTextContent('Page 1 of 6')
    expect(names()[0]).toBe('other_0')
  })
})

describe('ChangeList — empty and small lists', () => {
  it('shows the empty text when there are no accounts', () => {
    renderList([])
    expect(screen.getByText('Nothing here.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('has no expand control, search or pagination for short lists', () => {
    renderList(makeAccounts(4))
    expect(items()).toHaveLength(4)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })
})
