import React from 'react'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { hasSessionCookie } from '@/lib/auth/session'
import { getWorkspaceDataService } from '@/services/link.service'
import { DashboardClient } from '@/components/dashboard/DashboardClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Dashboard - Kumpulink',
  description: 'Manage your saved bookmarks, view automatic domain groupings, and check dead links.',
}

export default async function DashboardPage(): Promise<React.JSX.Element> {
  const session = await auth()

  if (!session?.user?.id) {
    const cookieExists = await hasSessionCookie()
    if (cookieExists) {
      redirect('/api/auth/clear-session')
    }
    redirect('/login')
  }

  const workspace = await getWorkspaceDataService(session.user.id, false)

  return (
    <DashboardClient
      initialLinks={workspace.links}
      initialDomains={workspace.domains}
      initialTags={workspace.tags}
      initialNextCursor={workspace.nextCursor}
      initialStats={workspace.stats}
    />
  )
}
