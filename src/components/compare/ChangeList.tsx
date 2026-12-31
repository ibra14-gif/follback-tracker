import { useId, useMemo, useState, type ReactNode, type Ref } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { Pagination } from '@/components/ui/Pagination'
import { SearchInput } from '@/components/ui/SearchInput'
import type { AccountEntry } from '@/types'
import { normalizeQuery } from '@/utils/accountFilters'
import { formatNumber } from '@/utils/format'
import { instagramProfileUrl } from '@/utils/instagram'

/** Accounts shown before the list is expanded. */
const COLLAPSED_COUNT = 6
/** Accounts rendered per page once expanded; only one page is ever in the DOM. */
export const CHANGE_LIST_PAGE_SIZE = 50

export interface ChangeListActionContext {
  /** All accounts matching the active search (across every page, not just rendered rows). */
  filteredAccounts: AccountEntry[]
  /** True when the list's internal search filter is actively narrowing the accounts. */
  isFiltered: boolean
  /** Total number of accounts in this category before filtering. */
  totalCount: number
}

interface ChangeListProps {
  title: string
  description: string
  accounts: AccountEntry[]
  tone: BadgeTone
  emptyText: string
  /** Extra header controls, e.g. an export button. Accepts a render function to receive filtered results. */
  action?: ReactNode | ((context: ChangeListActionContext) => ReactNode)
  /** Show the in-list search when expanded (off when the page already filters the list). */
  searchable?: boolean
  /** Increment to programmatically expand the list (for example, when jumped to from a summary card). */
  expandSignal?: number
  /** Ref attached to the list heading so keyboard focus can be moved here on jump. */
  headingRef?: Ref<HTMLHeadingElement>
}

interface PagingState {
  /** Inputs the page belongs to; a change resets to page 1. */
  accounts: AccountEntry[]
  query: string
  page: number
}

export function ChangeList({
  title,
  description,
  accounts,
  tone,
  emptyText,
  action,
  searchable = true,
  expandSignal,
  headingRef,
}: ChangeListProps) {
  const [expansion, setExpansion] = useState<{ expanded: boolean; signal: number | undefined }>({
    expanded: false,
    signal: expandSignal,
  })
  const [query, setQuery] = useState('')
  const [paging, setPaging] = useState<PagingState>({ accounts, query, page: 1 })

  // Derived expansion: when the parent increments expandSignal, treat the list as expanded
  // without triggering a cascading render in an effect.
  const expanded = (expandSignal !== undefined && expandSignal > 0 && expandSignal !== expansion.signal) || expansion.expanded

  const term = normalizeQuery(query)
  const isFiltered = expanded && term !== ''

  const filtered = useMemo(() => {
    if (!expanded || !term) return accounts
    return accounts.filter(
      (account) => account.username.includes(term) || account.displayUsername.toLowerCase().includes(term),
    )
  }, [accounts, term, expanded])

  const totalPages = Math.max(1, Math.ceil(filtered.length / CHANGE_LIST_PAGE_SIZE))
  // Derived reset: a new account list (e.g. other snapshots selected) or a new search starts at page 1.
  const requestedPage = paging.accounts === accounts && paging.query === query ? paging.page : 1
  const page = Math.min(requestedPage, totalPages)

  const visible = expanded
    ? filtered.slice((page - 1) * CHANGE_LIST_PAGE_SIZE, page * CHANGE_LIST_PAGE_SIZE)
    : accounts.slice(0, COLLAPSED_COUNT)
  const canExpand = accounts.length > COLLAPSED_COUNT
  const listId = useId()

  function goToPage(next: number) {
    setPaging({ accounts, query, page: Math.min(Math.max(1, next), totalPages) })
  }

  function toggleExpanded() {
    setExpansion({ expanded: !expanded, signal: expandSignal })
    setQuery('')
    setPaging({ accounts, query: '', page: 1 })
  }

  const headerAction =
    typeof action === 'function'
      ? action({ filteredAccounts: filtered, isFiltered, totalCount: accounts.length })
      : action

  const badgeLabel = isFiltered
    ? `${formatNumber(filtered.length)} of ${formatNumber(accounts.length)}`
    : formatNumber(accounts.length)

  return (
    <Card className="flex flex-col">
      <CardHeader
        title={title}
        description={description}
        headingRef={headingRef}
        headingTabIndex={headingRef ? -1 : undefined}
        action={
          <>
            {headerAction}
            <Badge tone={tone}>{badgeLabel}</Badge>
          </>
        }
      />
      {accounts.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-fg-muted">{emptyText}</p>
      ) : (
        <>
          {searchable && expanded && accounts.length > CHANGE_LIST_PAGE_SIZE && (
            <div className="px-5 pt-4">
              <SearchInput value={query} onChange={setQuery} label={`Search ${title}`} placeholder="Search by username…" />
            </div>
          )}

          {visible.length === 0 ? (
            <p className="flex-1 px-5 py-8 text-center text-sm text-fg-muted" role="status">
              No accounts match “{query.trim()}”.
            </p>
          ) : (
            <ul id={listId} aria-label={title} className="mt-3 flex-1 divide-y divide-line/70">
              {visible.map((account) => (
                <li key={account.username} className="flex items-center gap-3 px-5 py-2.5">
                  <Avatar username={account.displayUsername} size="sm" />
                  <a
                    href={instagramProfileUrl(account.username)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-sm text-fg hover:text-accent"
                  >
                    @{account.displayUsername}
                  </a>
                </li>
              ))}
            </ul>
          )}

          {expanded && totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={goToPage}
              label={`${title} pages`}
              className="border-t border-line px-5 py-3"
            />
          )}

          {canExpand && (
            <button
              type="button"
              onClick={toggleExpanded}
              aria-expanded={expanded}
              aria-controls={listId}
              className="border-t border-line px-5 py-3 text-left text-xs font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              {expanded ? 'Show less' : `Show all ${formatNumber(accounts.length)}`}
            </button>
          )}
        </>
      )}
    </Card>
  )
}
