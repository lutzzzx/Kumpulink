'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Chip } from '@/components/ui/Chip'
import styles from './DomainFilter.module.css'

export type DomainFilterItem = {
  id: string
  name: string
  displayName: string
  faviconUrl: string | null
  _count?: {
    links: number
  }
}

export interface DomainFilterProps {
  domains: DomainFilterItem[]
  selectedDomain: string | null
  onSelect: (domainName: string | null) => void
  totalCount: number
  isArchive?: boolean
  forceVertical?: boolean
}

export function DomainFilter({
  domains,
  selectedDomain,
  onSelect,
  totalCount,
  isArchive = false,
  forceVertical = false
}: DomainFilterProps): React.JSX.Element {
  const [domainSearch, setDomainSearch] = useState('')

  const visibleDomains = domainSearch.trim()
    ? domains.filter(
        (d) =>
          d.displayName.toLowerCase().includes(domainSearch.trim().toLowerCase()) ||
          d.name.toLowerCase().includes(domainSearch.trim().toLowerCase())
      )
    : domains

  return (
    <div className={`${styles.filterContainer} ${forceVertical ? styles.forceVertical : ''}`}>
      {/* Desktop Navigation */}
      <div className={styles.desktopWrapper}>
        {/* Workspace Navigation Section */}
        <div className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionLabel}>Workspace</span>
          </div>
          <nav className={styles.workspaceNav} aria-label="Workspace views">
            <Link
              href="/dashboard"
              className={`${styles.workspaceItem} ${!isArchive ? styles.workspaceItemActive : ''}`}
            >
              <span className={styles.workspaceIcon}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </span>
              <span className={styles.navLabel}>Bookmarks</span>
              {!isArchive && <span className={styles.workspaceBadge}>{totalCount}</span>}
            </Link>

            <Link
              href="/archive"
              className={`${styles.workspaceItem} ${isArchive ? styles.workspaceItemActive : ''}`}
            >
              <span className={styles.workspaceIcon}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <polyline points="21 8 21 21 3 21 3 8" />
                  <rect x="1" y="3" width="22" height="5" />
                  <line x1="10" y1="12" x2="14" y2="12" />
                </svg>
              </span>
              <span className={styles.navLabel}>Archive Vault</span>
              {isArchive && <span className={styles.workspaceBadge}>{totalCount}</span>}
            </Link>
          </nav>
        </div>

        <div className={styles.divider} />

        {/* Domains Filter Section */}
        <div className={styles.sectionBlock}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <h3 className={styles.sectionLabel}>Domains</h3>
              <span className={styles.headerCount}>{domains.length}</span>
            </div>

            {selectedDomain !== null && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => onSelect(null)}
              >
                Reset
              </button>
            )}
          </div>

          {domains.length > 5 && (
            <div className={styles.miniSearchWrap}>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className={styles.miniSearchIcon}
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={domainSearch}
                onChange={(e) => setDomainSearch(e.target.value)}
                placeholder="Filter domains..."
                className={styles.miniSearchInput}
                aria-label="Filter domains list"
              />
              {domainSearch && (
                <button
                  type="button"
                  className={styles.miniSearchClear}
                  onClick={() => setDomainSearch('')}
                  aria-label="Clear domain filter search"
                >
                  ×
                </button>
              )}
            </div>
          )}

          <nav className={styles.navList} aria-label="Filter by domain">
            <button
              type="button"
              className={`${styles.navItem} ${selectedDomain === null ? styles.active : ''}`}
              onClick={() => onSelect(null)}
            >
              <span className={styles.allIconWrapper}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                </svg>
              </span>
              <span className={styles.navLabel}>{isArchive ? 'All Archived' : 'All Domains'}</span>
              <span className={styles.navBadge}>{totalCount}</span>
            </button>

            {visibleDomains.length === 0 ? (
              <p className={styles.emptySearch}>No domains match &ldquo;{domainSearch}&rdquo;</p>
            ) : (
              visibleDomains.map((domain) => {
                const count = domain._count?.links ?? 0
                return (
                  <button
                    key={domain.id}
                    type="button"
                    className={`${styles.navItem} ${selectedDomain === domain.name ? styles.active : ''}`}
                    onClick={() => onSelect(selectedDomain === domain.name ? null : domain.name)}
                    title={domain.name}
                  >
                    <span className={styles.faviconWrapper}>
                      {domain.faviconUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={domain.faviconUrl}
                          alt=""
                          className={styles.navFavicon}
                          onError={(e) => {
                            ;(e.target as HTMLImageElement).src = `https://www.google.com/s2/favicons?domain=${domain.name}&sz=64`
                          }}
                        />
                      ) : (
                        <span className={styles.navFaviconFallback}>
                          {domain.displayName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </span>
                    <span className={styles.navLabel}>{domain.displayName}</span>
                    <span className={styles.navBadge}>{count}</span>
                  </button>
                )
              })
            )}
          </nav>
        </div>
      </div>

      {/* Mobile Chips Fallback */}
      <div className={styles.chipsList}>
        <Chip
          variant="filter"
          selected={selectedDomain === null}
          onClick={() => onSelect(null)}
        >
          All <span className={styles.count}>{totalCount}</span>
        </Chip>

        {domains.map((domain) => {
          const count = domain._count?.links ?? 0
          return (
            <Chip
              key={domain.id}
              variant="filter"
              selected={selectedDomain === domain.name}
              onClick={() => onSelect(domain.name)}
            >
              {domain.displayName} <span className={styles.count}>{count}</span>
            </Chip>
          )
        })}
      </div>
    </div>
  )
}
