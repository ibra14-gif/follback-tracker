import { Check, CheckCircle2, Copy, ExternalLink, EyeOff, MoreVertical, RotateCcw } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { useToast } from '@/context/toast-context'
import type { AccountEntry, AccountStatusKind } from '@/types'
import { formatDate } from '@/utils/format'
import { instagramProfileUrl } from '@/utils/instagram'

interface AccountRowProps {
  account: AccountEntry
  /** e.g. "Followed" → "Followed Mar 3, 2026" */
  timestampLabel: string
  /** Optional user triage status (kept separate from raw snapshot data). */
  status?: AccountStatusKind
  /** Whether to show a status pill on the row (e.g. inside All / Reviewed / Ignored views). */
  showStatusBadge?: boolean
  onMarkReviewed?: (account: AccountEntry) => void
  onIgnore?: (account: AccountEntry) => void
  onRestore?: (account: AccountEntry) => void
}

const iconButton =
  'flex size-10 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-card-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent min-[360px]:size-11'

function MobileTriageMenu({
  account,
  onMarkReviewed,
  onIgnore,
}: {
  account: AccountEntry
  onMarkReviewed?: (account: AccountEntry) => void
  onIgnore?: (account: AccountEntry) => void
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative sm:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Triage actions for @${account.displayUsername}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={iconButton}
      >
        <MoreVertical className="size-4" aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-20 mt-1 min-w-44 rounded-lg border border-line bg-card p-1 shadow-xl shadow-black/15 dark:shadow-black/50"
        >
          {onMarkReviewed && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onMarkReviewed(account)
              }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-fg transition-colors hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
              Mark reviewed
            </button>
          )}
          {onIgnore && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onIgnore(account)
              }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-fg-muted transition-colors hover:bg-card-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
            >
              <EyeOff className="size-4 shrink-0" aria-hidden="true" />
              Ignore account
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function AccountRow({
  account,
  timestampLabel,
  status,
  showStatusBadge = false,
  onMarkReviewed,
  onIgnore,
  onRestore,
}: AccountRowProps) {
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
    <li className="flex items-center gap-2 px-3 py-2.5 transition-colors hover:bg-card-hover/50 sm:gap-3 sm:px-5">
      <div className="hidden shrink-0 min-[360px]:flex">
        <Avatar username={account.displayUsername} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <a
            href={instagramProfileUrl(account.username)}
            target="_blank"
            rel="noopener noreferrer"
            className="break-words text-sm leading-snug font-medium text-fg [overflow-wrap:anywhere] hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            @{account.displayUsername}
          </a>
          {showStatusBadge && status === 'reviewed' && (
            <Badge tone="success">
              <CheckCircle2 aria-hidden="true" />
              Reviewed
            </Badge>
          )}
          {showStatusBadge && status === 'ignored' && (
            <Badge tone="neutral">
              <EyeOff aria-hidden="true" />
              Ignored
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs leading-snug text-fg-muted">
          {account.timestamp === null ? 'Date not included in export' : `${timestampLabel} ${formatDate(account.timestamp)}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center">
        {status ? (
          onRestore && (
            <button
              type="button"
              onClick={() => onRestore(account)}
              aria-label={`Restore @${account.displayUsername}`}
              title={`Restore @${account.displayUsername} to Needs review`}
              className={iconButton}
            >
              <RotateCcw className="size-4 text-accent" aria-hidden="true" />
            </button>
          )
        ) : (
          <>
            {onMarkReviewed && (
              <button
                type="button"
                onClick={() => onMarkReviewed(account)}
                aria-label={`Mark @${account.displayUsername} as reviewed`}
                title="Mark as reviewed"
                className="hidden size-10 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-card-hover hover:text-success focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:flex min-[360px]:size-11"
              >
                <CheckCircle2 className="size-4" aria-hidden="true" />
              </button>
            )}
            {onIgnore && (
              <button
                type="button"
                onClick={() => onIgnore(account)}
                aria-label={`Ignore @${account.displayUsername}`}
                title="Ignore account"
                className="hidden size-10 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-card-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:flex min-[360px]:size-11"
              >
                <EyeOff className="size-4" aria-hidden="true" />
              </button>
            )}
            {(onMarkReviewed || onIgnore) && (
              <MobileTriageMenu account={account} onMarkReviewed={onMarkReviewed} onIgnore={onIgnore} />
            )}
          </>
        )}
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
