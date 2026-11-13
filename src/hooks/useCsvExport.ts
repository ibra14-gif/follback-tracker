import { useCallback, useState } from 'react'
import { useToast } from '@/context/toast-context'
import { EXPORT_LISTS, type ExportListKind } from '@/services/export/exportLists'
import type { AccountEntry } from '@/types'
import { formatNumber } from '@/utils/format'

export interface CsvExportRequest {
  accounts: readonly AccountEntry[]
  kind: ExportListKind
  filename: string
}

/** Exports an account list as CSV. The CSV module (and PapaParse) load on first use. */
export function useCsvExport() {
  const showToast = useToast()
  const [isExporting, setIsExporting] = useState(false)

  const exportCsv = useCallback(
    async ({ accounts, kind, filename }: CsvExportRequest) => {
      const { label } = EXPORT_LISTS[kind]
      if (accounts.length === 0) {
        showToast({ variant: 'info', title: 'Nothing to export', description: `The “${label}” list is empty.` })
        return
      }
      setIsExporting(true)
      try {
        const { exportAccountsCsv } = await import('@/services/export/csvExport')
        const count = exportAccountsCsv(accounts, kind, filename)
        showToast({
          variant: 'success',
          title: 'CSV exported',
          description: `${formatNumber(count)} account${count === 1 ? '' : 's'} saved to ${filename}.`,
        })
      } catch {
        showToast({ variant: 'danger', title: 'Export failed', description: 'The CSV file could not be created.' })
      } finally {
        setIsExporting(false)
      }
    },
    [showToast],
  )

  return { exportCsv, isExporting }
}
