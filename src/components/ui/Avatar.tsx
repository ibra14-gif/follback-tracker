import { cn } from '@/utils/cn'

interface AvatarProps {
  username: string
  size?: 'sm' | 'md'
}

const sizes = { sm: 'size-7 text-xs', md: 'size-9 text-sm' } as const

/** Initial-based placeholder; exports contain no profile pictures. */
export function Avatar({ username, size = 'md' }: AvatarProps) {
  const initial = username.replace(/[^a-z0-9]/gi, '').charAt(0).toUpperCase() || '?'
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-line bg-canvas font-semibold text-fg-muted',
        sizes[size],
      )}
    >
      {initial}
    </span>
  )
}
