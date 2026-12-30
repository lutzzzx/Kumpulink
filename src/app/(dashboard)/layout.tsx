import React from 'react'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { hasSessionCookie } from '@/lib/auth/session'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { BottomNav } from '@/components/mobile/BottomNav'
import { MobileUIProvider } from '@/context/MobileUIContext'
import styles from './layout.module.css'

interface DashboardLayoutProps {
  children: React.ReactNode
}

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps): Promise<React.JSX.Element> {
  const session = await auth()

  if (!session?.user) {
    const cookieExists = await hasSessionCookie()
    if (cookieExists) {
      redirect('/api/auth/clear-session')
    }
    redirect('/login')
  }

  const userName = session.user.name || session.user.email || 'User'

  return (
    <MobileUIProvider>
      <div className={styles.layoutWrapper}>
        <DashboardHeader userName={userName} />
        <div className={styles.contentWrapper}>
          {children}
        </div>
        <BottomNav />
      </div>
    </MobileUIProvider>
  )
}
