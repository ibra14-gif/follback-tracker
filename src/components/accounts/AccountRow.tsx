import { Check, Copy, ExternalLink } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
  'flex size-11 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-card-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent'

export function AccountRow({ account, timestampLabel }: AccountRowProps) {
  const showToast = useToast()
  const [copied, setCopied] = useState(false)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
    },
    [],
  )

  async function copyUsername() {
    try {
      await navigator.clipboard.writeText(account.displayUsername)
      setCopied(true)
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
      resetTimerRef.current = window.setTimeout(() => setCopied(false), 1600)
      showToast({ variant: 'success', title: `Copied @${account.displayUsername}` })
    } catch {
      showToast({ variant: 'danger', title: 'Could not copy username', description: 'Clipboard access was blocked.' })
    }
  }

  return (
    <li className="flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-card-hover/50 sm:gap-3 sm:px-5">
      <div className="hidden shrink-0 min-[360px]:flex">
        <Avatar username={account.displayUsername} />
      </div>
      <div className="min-w-0 flex-1">
        <a
          href={instagramProfileUrl(account.username)}
          target="_blank"
          rel="noopener noreferrer"
          className="block break-words text-sm leading-snug font-medium text-fg [overflow-wrap:anywhere] hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          @{account.displayUsername}
        </a>
        <p className="mt-0.5 text-xs leading-snug text-fg-muted">
          {account.timestamp === null ? 'Date not included in export' : `${timestampLabel} ${formatDate(account.timestamp)}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={copyUsername}
          aria-label={copied ? `Copied @${account.displayUsername}` : `Copy @${account.displayUsername}`}
          className={iconButton}
        >
          {copied ? (
            <Check className="size-4 text-success" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
        </button>
        <span className="sr-only" aria-live="polite">
          {copied ? `Copied @${account.displayUsername}` : ''}
        </span>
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
