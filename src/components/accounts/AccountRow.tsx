import { Copy, ExternalLink } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { useToast } from '@/context/toast-context'
import type { AccountEntry } from '@/types'
import { formatDate } from '@/utils/format'
import { instagramProfileUrl } from '@/utils/instagram'

interface AccountRowProps {
  account: AccountEntry
  /** e.g. "Followed" → "Followed Mar 3, 2026" */
  timestampLabel: string
}

const iconButton =
  'flex size-8 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-card-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-accent'

export function AccountRow({ account, timestampLabel }: AccountRowProps) {
  const showToast = useToast()

  async function copyUsername() {
    try {
      await navigator.clipboard.writeText(account.displayUsername)
      showToast({ variant: 'success', title: `Copied @${account.displayUsername}` })
    } catch {
      showToast({ variant: 'danger', title: 'Could not copy username', description: 'Clipboard access was blocked.' })
    }
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-card-hover/50 sm:px-5">
      <Avatar username={account.displayUsername} />
      <div className="min-w-0 flex-1">
        <a
          href={instagramProfileUrl(account.username)}
          target="_blank"
          rel="noopener noreferrer"
          className="block truncate text-sm font-medium text-fg hover:text-accent"
        >
          @{account.displayUsername}
        </a>
        <p className="text-xs text-fg-muted">
          {account.timestamp === null ? 'Date not included in export' : `${timestampLabel} ${formatDate(account.timestamp)}`}
        </p>
      </div>
      <div className="flex items-center gap-0.5">
        <button type="button" onClick={copyUsername} aria-label={`Copy @${account.displayUsername}`} className={iconButton}>
          <Copy className="size-4" aria-hidden="true" />
        </button>
        <a
          href={instagramProfileUrl(account.username)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open @${account.displayUsername} on Instagram (opens in new tab)`}
          className={iconButton}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </div>
    </li>
  )
}
