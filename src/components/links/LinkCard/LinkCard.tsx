'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Tooltip } from '@/components/ui/Tooltip'
import { DeadLinkBadge } from '../DeadLinkBadge'
import styles from './LinkCard.module.css'

export type LinkItem = {
  id: string
  url: string
  title: string
  description: string | null
  faviconUrl: string | null
  isDead: boolean
  lastChecked: string | null
  httpStatus: number | null
  domain: {
    name: string
  }
  isArchived?: boolean
  tags?: { id: string; name: string; color: string }[]
  createdAt: string
  updatedAt: string
}

export interface LinkCardProps {
  link: LinkItem
  onEdit: (link: LinkItem) => void
  onDelete: (linkId: string) => void
  onArchive?: (linkId: string) => void
  onUnarchive?: (linkId: string) => void
  isSelectable?: boolean
  isSelected?: boolean
  onSelect?: (id: string, checked: boolean) => void
  onPreview?: (link: LinkItem) => void
  viewMode?: 'grid' | 'list'
}

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function LinkCard({
  link,
  onEdit,
  onDelete,
  onArchive,
  onUnarchive,
  isSelectable = false,
  isSelected = false,
  onSelect,
  onPreview,
  viewMode = 'grid',
}: LinkCardProps): React.JSX.Element {
  const [menuOpen, setMenuOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }

    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen])

  const cardClasses = [
    styles.card,
    viewMode === 'list' ? styles.cardList : '',
    link.isDead ? styles.cardDead : '',
    isSelectable ? styles.cardSelectable : '',
    isSelected ? styles.cardSelected : '',
    menuOpen ? styles.cardMenuOpen : '',
  ].filter(Boolean).join(' ')

  const shortDate = formatShortDate(link.createdAt)

  const renderStatusChip = (): React.JSX.Element => {
    if (link.isDead) {
      return (
        <Tooltip align="right" content={`Last checked: ${link.lastChecked ? new Date(link.lastChecked).toLocaleString() : 'Never'}. HTTP Status: ${link.httpStatus || 'Unreachable'}`}>
          <div>
            <DeadLinkBadge />
          </div>
        </Tooltip>
      )
    }
    if (link.lastChecked) {
      return (
        <Tooltip align="right" content={`Last checked: ${new Date(link.lastChecked).toLocaleString()}. HTTP Status: ${link.httpStatus || 200}`}>
          <div>
            <Chip variant="status" statusType="complete">Online</Chip>
          </div>
        </Tooltip>
      )
    }
    return (
      <Tooltip align="right" content="Not checked yet. Wait for scheduled check or click Check Health in header.">
        <div>
          <Chip variant="status" statusType="in-review">Pending</Chip>
        </div>
      </Tooltip>
    )
  }

  const renderMenu = (): React.JSX.Element => (
    <div className={styles.actionsCluster}>
      <a
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.externalBtn}
        title="Open directly in new tab"
        aria-label={`Open ${link.title} in new tab`}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
      </a>

      <div className={styles.menuContainer} ref={dropdownRef}>
        <button
          type="button"
          className={styles.kebabBtn}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Link actions"
          aria-expanded={menuOpen}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="12" cy="12" r="1.2" />
            <circle cx="12" cy="5" r="1.2" />
            <circle cx="12" cy="19" r="1.2" />
          </svg>
        </button>

        {menuOpen && (
          <div className={styles.dropdown} role="menu">
            {onPreview && (
              <button
                type="button"
                role="menuitem"
                className={`${styles.dropdownItem} ${styles.editItem}`}
                onClick={() => {
                  setMenuOpen(false)
                  onPreview(link)
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
                <span>Preview</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              className={`${styles.dropdownItem} ${styles.editItem}`}
              onClick={() => {
                setMenuOpen(false)
                onEdit(link)
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>Edit</span>
            </button>

            {link.isArchived ? (
              <button
                type="button"
                role="menuitem"
                className={`${styles.dropdownItem} ${styles.editItem}`}
                onClick={() => {
                  setMenuOpen(false)
                  onUnarchive?.(link.id)
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 11H5m14 0a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2m14 0V9a2 2 0 0 0-2-2M5 11V9a2 2 0 0 1 2-2m0 0V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M7 7h10" />
                </svg>
                <span>Restore</span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                className={`${styles.dropdownItem} ${styles.editItem}`}
                onClick={() => {
                  setMenuOpen(false)
                  onArchive?.(link.id)
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 8v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8" />
                  <polyline points="21 3 3 3 3 8 21 8" />
                  <line x1="10" y1="12" x2="14" y2="12" />
                </svg>
                <span>Archive</span>
              </button>
            )}

            <div className={styles.dropdownDivider} />

            <button
              type="button"
              role="menuitem"
              className={`${styles.dropdownItem} ${styles.deleteItem}`}
              onClick={() => {
                setMenuOpen(false)
                onDelete(link.id)
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <Card variant="raised" interactive className={cardClasses}>
      {isSelectable && (
        <div className={styles.checkboxContainer}>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={(e) => onSelect?.(link.id, e.target.checked)}
            className={styles.checkboxInput}
            aria-label={`Select ${link.title}`}
          />
        </div>
      )}

      <div className={styles.body}>
        <div className={styles.header}>
          <div className={styles.favicon}>
            {link.faviconUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={link.faviconUrl}
                alt=""
                className={styles.faviconImg}
                onError={(e) => {
                  ;(e.target as HTMLImageElement).src = `https://www.google.com/s2/favicons?domain=${link.domain.name}&sz=64`
                }}
              />
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            )}
          </div>

          <div className={styles.titleContainer}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (onPreview) {
                  e.preventDefault()
                  onPreview(link)
                }
              }}
              className={styles.titleLink}
              title={link.title}
            >
              {link.title}
            </a>
            {viewMode === 'list' && (
              <span className={styles.listSubUrl}>{link.domain.name}</span>
            )}
          </div>

          {viewMode === 'grid' && renderMenu()}
        </div>

        {viewMode === 'grid' && link.description && (
          <p className={styles.description}>{link.description}</p>
        )}

        {link.tags && link.tags.length > 0 && (
          <div className={styles.tagsContainer}>
            {link.tags.map((tag) => (
              <span
                key={tag.id}
                className={styles.tagChip}
                style={{ '--tag-color': tag.color } as React.CSSProperties}
              >
                <span className={styles.tagDot} />
                <span>{tag.name}</span>
              </span>
            ))}
            {link.tags.length > 2 && (
              <span className={styles.tagMoreBadge}>
                {`+${link.tags.length - 2}`}
              </span>
            )}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        {viewMode === 'grid' && (
          <div className={styles.metaLeft}>
            <span className={styles.domainName}>{link.domain.name}</span>
            {shortDate && <span className={styles.dateLabel}>{shortDate}</span>}
          </div>
        )}
        <div className={styles.statusWrapper}>
          {renderStatusChip()}
          {viewMode === 'list' && renderMenu()}
        </div>
      </div>
    </Card>
  )
}
