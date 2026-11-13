import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatNumber } from '@/utils/format'
import { Button } from './Button'

interface PaginationProps {
  /** 1-based current page. */
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** Accessible name, e.g. "New followers pages". */
  label: string
  className?: string
}

export function Pagination({ page, totalPages, onPageChange, label, className }: PaginationProps) {
  return (
    <nav aria-label={label} className={cn('flex items-center justify-between gap-3', className)}>
      <Button size="sm" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
        <ChevronLeft aria-hidden="true" />
        <span className="hidden sm:inline">Previous</span>
      </Button>
      <p className="text-xs text-fg-muted tabular-nums" aria-live="polite">
        Page <span className="font-medium text-fg">{formatNumber(page)}</span> of {formatNumber(totalPages)}
      </p>
      <Button size="sm" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">
        <span className="hidden sm:inline">Next</span>
        <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  )
}
