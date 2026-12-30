import React from 'react'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { hasSessionCookie } from '@/lib/auth/session'
import { getWorkspaceDataService } from '@/services/link.service'
import { ArchiveClient } from '@/components/links/ArchiveClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Archive - Kumpulink',
  description: 'Manage your archived bookmarks.',
}

export default async function ArchivePage(): Promise<React.JSX.Element> {
  const session = await auth()

  if (!session?.user?.id) {
    const cookieExists = await hasSessionCookie()
    if (cookieExists) {
      redirect('/api/auth/clear-session')
    }
    redirect('/login')
  }

  const workspace = await getWorkspaceDataService(session.user.id, true)

  return (
    <ArchiveClient
      initialLinks={workspace.links}
      initialDomains={workspace.domains}
      initialTags={workspace.tags}
      initialNextCursor={workspace.nextCursor}
      initialTotalCount={workspace.stats.totalCount}
    />
  )
}
