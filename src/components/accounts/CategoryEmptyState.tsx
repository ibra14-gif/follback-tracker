import { HeartHandshake, PartyPopper, UserRoundCheck, type LucideIcon } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import type { RelationshipCategory } from '@/types'

const CONTENT: Record<RelationshipCategory, { icon: LucideIcon; title: string; description: string }> = {
  notFollowingBack: {
    icon: PartyPopper,
    title: 'Everyone follows you back',
    description: 'Every account you follow also follows you. Nothing to clean up here.',
  },
  mutual: {
    icon: HeartHandshake,
    title: 'No mutual followers yet',
    description: 'None of the accounts you follow follow you back in this snapshot.',
  },
  followersOnly: {
    icon: UserRoundCheck,
    title: 'You follow back all your followers',
    description: 'There are no followers you haven’t followed back.',
  },
}

/** Shown when a category has no accounts at all (before any search or filter). */
export function CategoryEmptyState({ category }: { category: RelationshipCategory }) {
  const { icon, title, description } = CONTENT[category]
  return <EmptyState icon={icon} title={title} description={description} />
}
