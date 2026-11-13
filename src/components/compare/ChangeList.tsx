import { useId, useMemo, useState, type ReactNode } from 'react'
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

interface ChangeListProps {
  title: string
  description: string
  accounts: AccountEntry[]
  tone: BadgeTone
  emptyText: string
  /** Extra header controls, e.g. an export button. */
  action?: ReactNode
  /** Show the in-list search when expanded (off when the page already filters the list). */
  searchable?: boolean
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
}: ChangeListProps) {
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const [paging, setPaging] = useState<PagingState>({ accounts, query, page: 1 })

  const filtered = useMemo(() => {
    const term = normalizeQuery(query)
    if (!expanded || !term) return accounts
    return accounts.filter(
      (account) => account.username.includes(term) || account.displayUsername.toLowerCase().includes(term),
    )
  }, [accounts, query, expanded])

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
    setExpanded((value) => !value)
    setQuery('')
    setPaging({ accounts, query: '', page: 1 })
  }

  return (
    <Card className="flex flex-col">
      <CardHeader
        title={title}
        description={description}
        action={
          <>
            {action}
            <Badge tone={tone}>{formatNumber(accounts.length)}</Badge>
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
              className="border-t border-line px-5 py-3 text-left text-xs font-medium text-accent hover:text-accent-hover"
            >
              {expanded ? 'Show less' : `Show all ${formatNumber(accounts.length)}`}
            </button>
          )}
        </>
      )}
    </Card>
  )
}
