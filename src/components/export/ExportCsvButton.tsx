import { Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useCsvExport } from '@/hooks/useCsvExport'
import { EXPORT_LISTS, type ExportListKind } from '@/services/export/exportLists'
import type { AccountEntry } from '@/types'

interface ExportCsvButtonProps {
  accounts: readonly AccountEntry[]
  kind: ExportListKind
  filename: string
  /** Icon-only button (for compact card headers). */
  compact?: boolean
}

export function ExportCsvButton({ accounts, kind, filename, compact = false }: ExportCsvButtonProps) {
  const { exportCsv, isExporting } = useCsvExport()
  const empty = accounts.length === 0
  const label = `Export ${EXPORT_LISTS[kind].label} as CSV`

  return (
    <Button
      size={compact ? 'icon' : 'sm'}
      variant={compact ? 'ghost' : 'secondary'}
      onClick={() => void exportCsv({ accounts, kind, filename })}
      disabled={empty || isExporting}
      aria-label={label}
      title={empty ? 'Nothing to export' : label}
    >
      <Download aria-hidden="true" />
      {!compact && 'Export CSV'}
    </Button>
  )
}
