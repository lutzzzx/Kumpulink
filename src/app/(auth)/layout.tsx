import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import styles from './layout.module.css'

export default function AuthLayout({
  children
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className={styles.authContainer}>
      {/* Left Editorial Showcase Panel */}
      <aside className={styles.leftPanel}>
        <div className={styles.leftGrid} aria-hidden="true" />
        <div className={styles.glowOrbTop} aria-hidden="true" />
        <div className={styles.glowOrbBottom} aria-hidden="true" />

        <div className={styles.leftHeader}>
          <Link href="/" className={styles.logoLink}>
            <span className={styles.logoFrame}>
              <Image src="/logo.png" alt="Kumpulink Logo" width={28} height={28} priority />
            </span>
            <span className={styles.logo}>Kumpulink</span>
          </Link>
        </div>

        <div className={styles.leftContent}>
          <span className={styles.eyebrow}>Private Bookmark Workspace</span>
          <h1 className={styles.tagline}>
            Save once.
            <br />
            Find it in seconds.
          </h1>
          <p className={styles.description}>
            Kumpulink auto-groups every URL by domain, scrapes page details, and continuously monitors for broken links—strictly isolated to your account.
          </p>

          {/* Frosted Bookmark Preview Cards */}
          <div className={styles.showcaseStack} aria-hidden="true">
            <div className={styles.glassMiniCard}>
              <div className={styles.miniCardRow}>
                <span className={styles.miniBadge}>GH</span>
                <div className={styles.miniCardText}>
                  <span className={styles.miniCardTitle}>Next.js App Router Patterns</span>
                  <span className={styles.miniCardDomain}>github.com · 4 links grouped</span>
                </div>
                <span className={styles.miniOnlinePill}>Online</span>
              </div>
            </div>

            <div className={`${styles.glassMiniCard} ${styles.glassMiniCardOffset}`}>
              <div className={styles.miniCardRow}>
                <span className={`${styles.miniBadge} ${styles.miniBadgeBlue}`}>FG</span>
                <div className={styles.miniCardText}>
                  <span className={styles.miniCardTitle}>Design Tokens Reference</span>
                  <span className={styles.miniCardDomain}>figma.com · Checked 2m ago</span>
                </div>
                <span className={styles.miniAccentDot} />
              </div>
            </div>
          </div>
        </div>

        <div className={styles.leftFooter}>
          <Link href="/" className={styles.backHomeLink}>
            ← Back to landing page
          </Link>
        </div>
      </aside>

      {/* Right Form Panel */}
      <div className={styles.rightPanel}>
        <div className={styles.rightTopBar}>
          <Link href="/" className={styles.mobileBrand}>
            <span className={styles.mobileLogoFrame}>
              <Image src="/logo.png" alt="Kumpulink Logo" width={24} height={24} priority />
            </span>
            <span className={styles.mobileLogoText}>Kumpulink</span>
          </Link>
          <div className={styles.topBarRight}>
            <Link href="/" className={styles.desktopHomeLink}>
              Home
            </Link>
            <ThemeToggle />
          </div>
        </div>

        <div className={styles.formWrapper}>
          <div className={styles.formContainer}>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
