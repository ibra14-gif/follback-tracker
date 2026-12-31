import { createContext, useContext } from 'react'

export interface UploadDialogOptions {
  showGuide?: boolean
}

export interface UploadDialogContextValue {
  openUploadDialog: (options?: UploadDialogOptions) => void
}

export const UploadDialogContext = createContext<UploadDialogContextValue | null>(null)

export function useUploadDialog(): UploadDialogContextValue {
  const context = useContext(UploadDialogContext)
  if (!context) throw new Error('useUploadDialog must be used inside <UploadDialogProvider>')
  return context
}
