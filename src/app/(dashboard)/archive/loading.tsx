import React from 'react'
import { Skeleton } from '@/components/ui/Skeleton'
import { DomainSectionSkeleton } from '@/components/dashboard/DomainSectionSkeleton'
import styles from '@/components/links/ArchiveClient/ArchiveClient.module.css'

export default function ArchiveLoading(): React.JSX.Element {
  const dummySidebarItems = Array.from({ length: 4 })

  return (
    <div className={styles.dashboardLayout}>
      <aside className={styles.sidebar}>
        <div className={styles.toolbar}>
          <Skeleton width="100px" height="14px" />
          {dummySidebarItems.map((_, index) => (
            <Skeleton key={index} width="100%" height="38px" borderRadius="var(--radius-md)" />
          ))}
        </div>
      </aside>

      <main className={styles.mainContent}>
        <div className={styles.archiveBanner}>
          <div className={styles.archiveBannerInfo}>
            <Skeleton width="90px" height="12px" />
            <Skeleton width="220px" height="28px" />
            <Skeleton width="300px" height="14px" />
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.searchContainer}>
            <Skeleton height="42px" borderRadius="var(--radius-md)" />
          </div>
          <div className={styles.toolbarActions}>
            <Skeleton width="140px" height="42px" borderRadius="var(--radius-md)" />
          </div>
        </div>

        <DomainSectionSkeleton cardCount={6} />
      </main>
    </div>
  )
}
