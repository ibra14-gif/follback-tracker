import { GitCompareArrows, History, LayoutDashboard, Settings, Users, type LucideIcon } from 'lucide-react'
import type { RouteId } from '@/hooks/useHashRoute'

export interface NavItem {
  id: RouteId
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'accounts', label: 'Accounts', icon: Users },
  { id: 'history', label: 'History', icon: History },
  { id: 'compare', label: 'Compare', icon: GitCompareArrows },
  { id: 'settings', label: 'Settings', icon: Settings },
]
