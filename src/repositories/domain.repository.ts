import { userDomainsCollection } from '@/lib/firebase/collections'
import { type DomainFilterItem } from '@/components/dashboard/DomainFilter'

export async function listUserDomains(
  userId: string,
  mode: 'active' | 'archived'
): Promise<DomainFilterItem[]> {
  const countField = mode === 'active' ? 'activeCount' : 'archivedCount'

  const snapshot = await userDomainsCollection(userId)
    .where(countField, '>', 0)
    .get()

  const domains: DomainFilterItem[] = snapshot.docs.map((doc) => {
    const data = doc.data()
    return {
      id: doc.id,
      name: data.name,
      displayName: data.displayName,
      faviconUrl: data.faviconUrl ?? null,
      _count: {
        links: mode === 'active' ? data.activeCount : data.archivedCount,
      },
    }
  })

  domains.sort((a, b) => a.name.localeCompare(b.name))
  return domains
}
