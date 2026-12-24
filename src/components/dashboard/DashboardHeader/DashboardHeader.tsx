'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import { Button } from '@/components/ui/Button'
import { AddLinkModal } from '@/components/links/AddLinkModal'
import { logoutUser } from '@/actions/auth.actions'
import { checkLinksAction } from '@/actions/link.actions'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { useMobileUI } from '@/context/MobileUIContext'
import { Modal } from '@/components/ui/Modal'
import styles from './DashboardHeader.module.css'

export interface DashboardHeaderProps {
  userName: string | null
}

export function DashboardHeader({ userName }: DashboardHeaderProps): React.JSX.Element {
  const pathname = usePathname()
  const { addModalOpen, setAddModalOpen } = useMobileUI()
  const [checking, setChecking] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  const handleLogoutClick = () => {
    setShowLogoutConfirm(true)
  }

  const handleLogoutConfirm = async () => {
    setShowLogoutConfirm(false)
    await logoutUser()
  }

  const handleCheckLinks = async () => {
    setChecking(true)
    try {
      await checkLinksAction()
    } catch (err) {
      console.error(err)
    } finally {
      setChecking(false)
    }
  }

  const isDashboard = pathname === '/dashboard'
  const isArchive = pathname === '/archive'

  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          {/* Left: Brand & Quick Nav */}
          <div className={styles.leftArea}>
            <Link href="/dashboard" className={styles.logoLink}>
              <span className={styles.logoFrame}>
                <Image src="/logo.png" alt="Kumpulink Logo" className={styles.logoImg} width={26} height={26} priority />
              </span>
              <span className={styles.logoText}>Kumpulink</span>
            </Link>
            <span className={styles.liveBadge} title="Dead-link monitor active">
              <span className={styles.liveDot} />
              <span className={styles.liveLabel}>Monitor</span>
            </span>

            <nav className={styles.workspaceTabs} aria-label="Workspace Views">
              <Link
                href="/dashboard"
                className={`${styles.tabLink} ${isDashboard ? styles.tabActive : ''}`}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="3" width="7" height="9" rx="1" />
                  <rect x="14" y="3" width="7" height="5" rx="1" />
                  <rect x="14" y="12" width="7" height="9" rx="1" />
                  <rect x="3" y="16" width="7" height="5" rx="1" />
                </svg>
                <span>Bookmarks</span>
              </Link>
              <Link
                href="/archive"
                className={`${styles.tabLink} ${isArchive ? styles.tabActive : ''}`}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="21 8 21 21 3 21 3 8" />
                  <rect x="1" y="3" width="22" height="5" />
                  <line x1="10" y1="12" x2="14" y2="12" />
                </svg>
                <span>Archive</span>
              </Link>
            </nav>
          </div>

          {/* Right: Actions & User */}
          <div className={styles.rightArea}>
            <button
              type="button"
              onClick={handleCheckLinks}
              disabled={checking}
              className={styles.checkBtn}
              title="Run dead-link check now"
              aria-label="Check link status"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                className={checking ? styles.spinIcon : ''}
              >
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
              <span className={styles.btnText}>{checking ? 'Checking...' : 'Check Health'}</span>
            </button>

            <Button
              variant="primary"
              size="md"
              className={styles.addBtn}
              onClick={() => setAddModalOpen(true)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Add Link</span>
            </Button>

            <div className={styles.divider} aria-hidden="true" />

            <ThemeToggle />

            {userName && (
              <div className={styles.userProfile} title={`Signed in as ${userName}`}>
                <div className={styles.avatar}>
                  {userName.charAt(0).toUpperCase()}
                </div>
                <span className={styles.userName}>{userName}</span>
              </div>
            )}

            <button
              type="button"
              className={styles.logoutBtn}
              onClick={handleLogoutClick}
              title="Sign Out"
              aria-label="Sign Out"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <AddLinkModal isOpen={addModalOpen} onClose={() => setAddModalOpen(false)} />

      <Modal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        title="Sign Out"
      >
        <div className={styles.confirmText}>
          Are you sure you want to sign out of your Kumpulink workspace?
        </div>
        <div className={styles.confirmActions}>
          <Button
            variant="ghost"
            size="md"
            onClick={() => setShowLogoutConfirm(false)}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={handleLogoutConfirm}
          >
            Sign Out
          </Button>
        </div>
      </Modal>
    </>
  )
}
