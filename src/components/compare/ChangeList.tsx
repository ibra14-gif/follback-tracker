import { useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import type { AccountEntry } from '@/types'
import { formatNumber } from '@/utils/format'
import { instagramProfileUrl } from '@/utils/instagram'

const COLLAPSED_COUNT = 6

interface ChangeListProps {
  title: string
  description: string
  accounts: AccountEntry[]
  tone: BadgeTone
  emptyText: string
}

export function ChangeList({ title, description, accounts, tone, emptyText }: ChangeListProps) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? accounts : accounts.slice(0, COLLAPSED_COUNT)
  const hiddenCount = accounts.length - COLLAPSED_COUNT

  return (
    <Card className="flex flex-col">
      <CardHeader title={title} description={description} action={<Badge tone={tone}>{formatNumber(accounts.length)}</Badge>} />
      {accounts.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-fg-muted">{emptyText}</p>
      ) : (
        <>
          <ul className="mt-3 flex-1 divide-y divide-line/70">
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
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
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
