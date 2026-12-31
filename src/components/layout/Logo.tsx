import { useId } from 'react'

export function Logo() {
  const gradientId = `fb-logo-grad-${useId().replace(/:/g, '')}`

  return (
    <div className="flex items-center gap-2.5">
      <svg className="size-8 shrink-0" viewBox="0 0 64 64" role="img" aria-label="FollowBack Tracker logo">
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="16" y1="12" x2="54" y2="54">
            <stop offset="0%" stopColor="#8b7cff" />
            <stop offset="100%" stopColor="#47bfff" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="#0b0d12" />
        <g fill="none" stroke={`url(#${gradientId})`} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 14v36" />
          <path d="M20 14h26" />
          <path d="M20 30h18" />
          <path d="M30 46l7 7 15-17" />
        </g>
      </svg>
      <span className="text-sm font-semibold tracking-tight text-fg">
        FollowBack <span className="text-fg-muted">Tracker</span>
      </span>
    </div>
  )
}
