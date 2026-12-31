import { Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { ButtonVariant } from '@/components/ui/button-styles'
import { useCsvExport } from '@/hooks/useCsvExport'
import { EXPORT_LISTS, type ExportListKind } from '@/services/export/exportLists'
import type { AccountEntry } from '@/types'
import { formatNumber } from '@/utils/format'

interface ExportCsvButtonProps {
  accounts: readonly AccountEntry[]
  kind: ExportListKind
  filename: string
  /** Icon-only button (for compact card headers). */
  compact?: boolean
  /** Marks the export as representing filtered results rather than the entire category. */
  filtered?: boolean
  /** Override visible button text for non-compact buttons. */
  label?: string
  /** Override button visual variant. */
  variant?: ButtonVariant
}

export function ExportCsvButton({
  accounts,
  kind,
  filename,
  compact = false,
  filtered = false,
  label,
  variant,
}: ExportCsvButtonProps) {
  const { exportCsv, isExporting } = useCsvExport()
  const count = accounts.length
  const empty = count === 0
  const listLabel = EXPORT_LISTS[kind].label

  const visibleLabel =
    label ??
    (filtered
      ? `Export ${formatNumber(count)} ${count === 1 ? 'result' : 'results'}`
      : `Export ${formatNumber(count)} ${count === 1 ? 'account' : 'accounts'}`)

  const accessibleLabel = empty
    ? `Export ${listLabel} as CSV (no matching accounts)`
    : filtered
      ? `Export ${formatNumber(count)} filtered ${listLabel} ${count === 1 ? 'result' : 'results'} as CSV`
      : `Export ${formatNumber(count)} ${listLabel} ${count === 1 ? 'account' : 'accounts'} as CSV`

  return (
    <Button
      size={compact ? 'icon' : 'sm'}
      variant={variant ?? (compact ? 'ghost' : 'secondary')}
      onClick={() => void exportCsv({ accounts, kind, filename })}
      disabled={empty || isExporting}
      aria-label={accessibleLabel}
      title={empty ? 'Nothing to export' : accessibleLabel}
    >
      <Download aria-hidden="true" />
      {!compact && visibleLabel}
    </Button>
  )
}
