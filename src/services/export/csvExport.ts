/**
 * CSV generation and local download. Files are created in the browser and
 * saved through a temporary object URL; nothing is uploaded.
 */
import Papa from 'papaparse'
import { instagramProfileUrl } from '@/utils/instagram'
import type { AccountEntry } from '@/types'
import { EXPORT_LISTS, toIsoDate, type ExportListKind } from './exportLists'

/** UTF-8 byte order mark so spreadsheet apps (Excel) detect the encoding. */
export const UTF8_BOM = '﻿'
export const CSV_MIME_TYPE = 'text/csv;charset=utf-8'

export function csvHeaders(kind: ExportListKind): string[] {
  return ['Username', 'Profile URL', EXPORT_LISTS[kind].dateHeader, 'List']
}

/**
 * Builds RFC 4180 CSV (CRLF line endings, every line terminated, quoted when
 * needed). Values that a spreadsheet could interpret as a formula
 * (=, +, -, @, tab, CR) are prefixed with a single quote.
 * An empty list produces a header-only file.
 */
export function buildAccountsCsv(accounts: readonly AccountEntry[], kind: ExportListKind): string {
  const { label } = EXPORT_LISTS[kind]
  const csv = Papa.unparse(
    {
      fields: csvHeaders(kind),
      data: accounts.map((account) => [
        account.displayUsername,
        instagramProfileUrl(account.username),
        account.timestamp === null ? '' : toIsoDate(account.timestamp),
        label,
      ]),
    },
    { newline: '\r\n', escapeFormulae: true, quotes: false, header: true },
  )
  // PapaParse only terminates the last line when there are no data rows; make it consistent.
  return csv.endsWith('\r\n') ? csv : `${csv}\r\n`
}

export function createCsvBlob(csv: string): Blob {
  return new Blob([UTF8_BOM, csv], { type: CSV_MIME_TYPE })
}

/** How long the object URL stays valid; long enough for every browser to start the download. */
const REVOKE_DELAY_MS = 1000

/** Saves the CSV locally via a temporary object URL, which is revoked afterwards. */
export function downloadCsv(csv: string, filename: string): void {
  const url = URL.createObjectURL(createCsvBlob(csv))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
  }
}

/** Generates and downloads a CSV for one account list. Returns the number of rows exported. */
export function exportAccountsCsv(accounts: readonly AccountEntry[], kind: ExportListKind, filename: string): number {
  downloadCsv(buildAccountsCsv(accounts, kind), filename)
  return accounts.length
}
