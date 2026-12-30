'use client'

import React, { useState, useTransition } from 'react'
import Link from 'next/link'
import { SearchBar } from '@/components/dashboard/SearchBar'
import { DomainFilter, type DomainFilterItem } from '@/components/dashboard/DomainFilter'
import { LinkCard, type LinkItem } from '@/components/links/LinkCard'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { deleteLinkAction, unarchiveLinkAction, bulkDeleteAction, bulkUnarchiveAction, loadMoreLinksAction } from '@/actions/link.actions'
import { BulkActionBar } from '@/components/dashboard/BulkActionBar'
import { useMobileUI } from '@/context/MobileUIContext'
import { FilterSheet } from '@/components/mobile/FilterSheet'
import { TagManager } from '@/components/tags/TagManager'
import { WebviewModal } from '@/components/links/WebviewModal'
import { EditLinkModal } from '@/components/links/EditLinkModal'
import { SortControl, type SortOption } from '@/components/dashboard/SortControl'
import { TagFilter } from '@/components/dashboard/TagFilter'
import { type TagItem } from '@/components/tags/TagPicker'
import styles from './ArchiveClient.module.css'

export interface ArchiveClientProps {
  initialLinks: LinkItem[]
  initialDomains: DomainFilterItem[]
  initialTags?: TagItem[]
  initialNextCursor?: string | null
  initialTotalCount?: number
}

type ViewMode = 'grid' | 'list'

export function ArchiveClient({
  initialLinks,
  initialDomains,
  initialTags = [],
  initialNextCursor = null,
  initialTotalCount,
}: ArchiveClientProps): React.JSX.Element {
  const [pagination, setPagination] = useState<{
    base: LinkItem[]
    extra: LinkItem[]
    cursor: string | null
  }>({
    base: initialLinks,
    extra: [],
    cursor: initialNextCursor,
  })
  const isSameBase = pagination.base === initialLinks
  const links = isSameBase ? [...initialLinks, ...pagination.extra] : initialLinks
  const nextCursor = isSameBase ? pagination.cursor : initialNextCursor
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null)
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null)
  const [sortOption, setSortOption] = useState<SortOption>('updatedAt-desc')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [collapsedDomains, setCollapsedDomains] = useState<Record<string, boolean>>({})

  // Modals state
  const [editingLink, setEditingLink] = useState<LinkItem | null>(null)
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null)
  const [previewLink, setPreviewLink] = useState<LinkItem | null>(null)
  const { filterSheetOpen, setFilterSheetOpen, tagManagerOpen, setTagManagerOpen } = useMobileUI()
  const [isPending, startTransition] = useTransition()
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean
    title: string
    message: string
    confirmText?: string
    confirmVariant?: 'primary' | 'destructive' | 'ghost'
    showCancel?: boolean
    onConfirm: () => void
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  })

  // Bulk select states
  const [isBulkMode, setIsBulkMode] = useState(false)
  const [selectedLinkIds, setSelectedLinkIds] = useState<string[]>([])

  const totalCount = initialTotalCount ?? links.length

  const tagCounts: Record<string, number> = {}
  links.forEach((link) => {
    link.tags?.forEach((t) => {
      tagCounts[t.id] = (tagCounts[t.id] || 0) + 1
    })
  })

  const filteredLinks = links.filter((link) => {
    const q = searchQuery.trim().toLowerCase()
    const matchesSearch = !q ||
      link.title.toLowerCase().includes(q) ||
      (link.description?.toLowerCase() || '').includes(q) ||
      link.url.toLowerCase().includes(q) ||
      link.domain.name.toLowerCase().includes(q) ||
      (link.tags?.some((tag) => tag.name.toLowerCase().includes(q)) || false)

    const matchesDomain = selectedDomain ? link.domain.name === selectedDomain : true
    const matchesTag = selectedTagId
      ? link.tags?.some((t) => t.id === selectedTagId) || false
      : true

    return matchesSearch && matchesDomain && matchesTag
  })

  const sortedLinks = [...filteredLinks].sort((a, b) => {
    switch (sortOption) {
      case 'title-asc':
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
      case 'title-desc':
        return b.title.localeCompare(a.title, undefined, { sensitivity: 'base' })
      case 'createdAt-asc':
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      case 'createdAt-desc':
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      case 'updatedAt-asc':
        return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
      case 'updatedAt-desc':
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      default:
        return 0
    }
  })

  const groupedLinks: Record<string, { domain: { name: string; displayName: string; faviconUrl: string | null }; links: LinkItem[] }> = {}

  sortedLinks.forEach((link) => {
    const dName = link.domain.name
    if (!groupedLinks[dName]) {
      groupedLinks[dName] = {
        domain: {
          name: dName,
          displayName: link.domain.name.split('.')[0].charAt(0).toUpperCase() + link.domain.name.split('.')[0].slice(1),
          faviconUrl: link.faviconUrl,
        },
        links: [],
      }
    }
    groupedLinks[dName].links.push(link)
  })

  Object.keys(groupedLinks).forEach((key) => {
    const domainRecord = initialDomains.find((d) => d.name === key)
    if (domainRecord) {
      groupedLinks[key].domain.displayName = domainRecord.displayName
      groupedLinks[key].domain.faviconUrl = domainRecord.faviconUrl
    }
  })

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedDomain || selectedTagId)

  const clearAllFilters = () => {
    setSearchQuery('')
    setSelectedDomain(null)
    setSelectedTagId(null)
  }

  const handleDeleteConfirm = () => {
    if (!deletingLinkId) return
    setDeleteError(null)

    startTransition(async () => {
      const res = await deleteLinkAction(deletingLinkId)
      if (res.success) {
        setDeletingLinkId(null)
      } else {
        setDeleteError(res.error || 'Failed to delete link.')
      }
    })
  }

  const handleUnarchiveLink = (linkId: string) => {
    startTransition(async () => {
      const res = await unarchiveLinkAction(linkId)
      if (!res.success) {
        setConfirmModal({
          isOpen: true,
          title: 'Restore Error',
          message: res.error || 'Failed to restore link.',
          confirmText: 'OK',
          confirmVariant: 'primary',
          showCancel: false,
          onConfirm: () => {},
        })
      }
    })
  }

  const handleSelectLink = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedLinkIds((prev) => [...prev, id])
    } else {
      setSelectedLinkIds((prev) => prev.filter((item) => item !== id))
    }
  }

  const handleDeselectAll = () => {
    setSelectedLinkIds([])
  }

  const handleBulkUnarchive = () => {
    if (selectedLinkIds.length === 0) return
    setConfirmModal({
      isOpen: true,
      title: 'Restore Bookmarks',
      message: `Are you sure you want to restore ${selectedLinkIds.length} bookmarks back to your active dashboard?`,
      confirmText: 'Restore',
      confirmVariant: 'primary',
      showCancel: true,
      onConfirm: () => {
        startTransition(async () => {
          const res = await bulkUnarchiveAction({ linkIds: selectedLinkIds })
          if (res.success) {
            setSelectedLinkIds([])
            setIsBulkMode(false)
          } else {
            setConfirmModal({
              isOpen: true,
              title: 'Error',
              message: res.error || 'Failed to restore links.',
              confirmText: 'OK',
              confirmVariant: 'primary',
              showCancel: false,
              onConfirm: () => {},
            })
          }
        })
      },
    })
  }

  const handleBulkDelete = () => {
    if (selectedLinkIds.length === 0) return
    setConfirmModal({
      isOpen: true,
      title: 'Permanently Delete Bookmarks',
      message: `Are you sure you want to permanently delete ${selectedLinkIds.length} bookmarks? This cannot be undone.`,
      confirmText: 'Delete',
      confirmVariant: 'destructive',
      showCancel: true,
      onConfirm: () => {
        startTransition(async () => {
          const res = await bulkDeleteAction({ linkIds: selectedLinkIds })
          if (res.success) {
            setSelectedLinkIds([])
            setIsBulkMode(false)
          } else {
            setConfirmModal({
              isOpen: true,
              title: 'Error',
              message: res.error || 'Failed to delete links.',
              confirmText: 'OK',
              confirmVariant: 'primary',
              showCancel: false,
              onConfirm: () => {},
            })
          }
        })
      },
    })
  }

  const toggleBulkMode = () => {
    setIsBulkMode(!isBulkMode)
    setSelectedLinkIds([])
  }

  const toggleDomainCollapse = (domainKey: string) => {
    setCollapsedDomains((prev) => ({
      ...prev,
      [domainKey]: !prev[domainKey],
    }))
  }

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return
    setIsLoadingMore(true)
    setLoadMoreError(null)
    try {
      const res = await loadMoreLinksAction({
        isArchived: true,
        cursorId: nextCursor,
      })
      if (res.success && res.data) {
        const nextItems = res.data.links
        const nextCursorValue = res.data.nextCursor
        setPagination((prev) => {
          const prevExtra = prev.base === initialLinks ? prev.extra : []
          const seen = new Set([...initialLinks, ...prevExtra].map((item) => item.id))
          return {
            base: initialLinks,
            extra: [...prevExtra, ...nextItems.filter((item) => !seen.has(item.id))],
            cursor: nextCursorValue,
          }
        })
      } else {
        setLoadMoreError(res.error || 'Failed to load more archived bookmarks.')
      }
    } catch {
      setLoadMoreError('Failed to load more archived bookmarks.')
    } finally {
      setIsLoadingMore(false)
    }
  }

  return (
    <div className={styles.dashboardLayout}>
      {/* Unified Workspace Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarCard}>
          <div className={styles.sidebarAccentBar} aria-hidden="true" />
          <div className={styles.sidebarBody}>
            <DomainFilter
              domains={initialDomains}
              selectedDomain={selectedDomain}
              onSelect={setSelectedDomain}
              totalCount={totalCount}
              isArchive={true}
            />
            <div className={styles.sidebarDivider} />
            <TagFilter
              tags={initialTags}
              selectedTagId={selectedTagId}
              onSelectTag={setSelectedTagId}
              tagCounts={tagCounts}
              onManageTags={() => setTagManagerOpen(true)}
            />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        {/* Archive Header Banner */}
        <section className={styles.archiveBanner}>
          <div className={styles.archiveBannerInfo}>
            <span className={styles.archiveEyebrow}>Archive Vault</span>
            <h1 className={styles.archiveTitle}>Archived Bookmarks</h1>
            <p className={styles.archiveDesc}>
              {totalCount} archived {totalCount === 1 ? 'link' : 'links'} across {initialDomains.length} {initialDomains.length === 1 ? 'domain' : 'domains'}. Restore anytime to bring them back to your main workspace.
            </p>
          </div>
          <Link href="/dashboard" className={styles.backLinkWrapper}>
            <Button variant="ghost" size="sm">
              ← Active Bookmarks
            </Button>
          </Link>
        </section>

        {/* Unified Toolbar */}
        <div className={styles.toolbar}>
          <div className={styles.searchContainer}>
            <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search archived bookmarks..." />
          </div>

          <div className={styles.toolbarControls}>
            <SortControl value={sortOption} onChange={setSortOption} />

            <div className={styles.viewToggle} role="group" aria-label="Layout view">
              <button
                type="button"
                className={`${styles.viewBtn} ${viewMode === 'grid' ? styles.viewBtnActive : ''}`}
                onClick={() => setViewMode('grid')}
                title="Grid view"
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
              <button
                type="button"
                className={`${styles.viewBtn} ${viewMode === 'list' ? styles.viewBtnActive : ''}`}
                onClick={() => setViewMode('list')}
                title="Compact list view"
                aria-label="Compact list view"
                aria-pressed={viewMode === 'list'}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
              </button>
            </div>

            <div className={styles.toolbarActions}>
              <Button
                variant={isBulkMode ? 'primary' : 'ghost'}
                size="md"
                onClick={toggleBulkMode}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
                <span>{isBulkMode ? 'Done' : 'Select'}</span>
              </Button>
            </div>
          </div>
        </div>

        {filteredLinks.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="21 8 21 21 3 21 3 8" />
                <rect x="1" y="3" width="22" height="5" />
                <line x1="10" y1="12" x2="14" y2="12" />
              </svg>
            </div>
            <h2 className={styles.emptyTitle}>
              {hasActiveFilters ? 'No matching archived bookmarks' : 'Your archive is empty'}
            </h2>
            <p className={styles.emptyDesc}>
              {hasActiveFilters
                ? 'Try clearing your search or filter selections.'
                : 'Bookmarks you archive from your dashboard will be stored safely here.'}
            </p>
            {hasActiveFilters && (
              <Button variant="ghost" size="md" onClick={clearAllFilters}>
                Reset Filters
              </Button>
            )}
          </div>
        ) : (
          Object.keys(groupedLinks).map((domainKey) => {
            const group = groupedLinks[domainKey]
            const isCollapsed = Boolean(collapsedDomains[domainKey])
            return (
              <section key={domainKey} className={styles.domainSection}>
                <div
                  className={styles.domainHeader}
                  onClick={() => toggleDomainCollapse(domainKey)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={!isCollapsed}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleDomainCollapse(domainKey)
                    }
                  }}
                >
                  <div className={styles.domainHeaderLeft}>
                    <span className={styles.domainFaviconFrame}>
                      {group.domain.faviconUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={group.domain.faviconUrl}
                          alt=""
                          className={styles.domainFavicon}
                          onError={(e) => {
                            ;(e.target as HTMLImageElement).src = `https://www.google.com/s2/favicons?domain=${domainKey}&sz=64`
                          }}
                        />
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" />
                        </svg>
                      )}
                    </span>
                    <div className={styles.domainHeadingGroup}>
                      <h2 className={styles.domainTitle}>{group.domain.displayName}</h2>
                      <span className={styles.domainHost}>{group.domain.name}</span>
                    </div>
                    <span className={styles.domainCountPill}>{group.links.length}</span>
                  </div>

                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    className={`${styles.domainCollapseIcon} ${isCollapsed ? styles.collapsed : ''}`}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>

                {!isCollapsed && (
                  <div className={viewMode === 'list' ? styles.linksList : styles.linksGrid}>
                    {group.links.map((link) => (
                      <LinkCard
                        key={link.id}
                        link={link}
                        viewMode={viewMode}
                        onEdit={setEditingLink}
                        onDelete={setDeletingLinkId}
                        onUnarchive={handleUnarchiveLink}
                        isSelectable={isBulkMode}
                        isSelected={selectedLinkIds.includes(link.id)}
                        onSelect={handleSelectLink}
                        onPreview={setPreviewLink}
                      />
                    ))}
                  </div>
                )}
              </section>
            )
          })
        )}

        {nextCursor && (
          <div className={styles.loadMoreContainer}>
            {loadMoreError && <p className={styles.loadMoreError}>{loadMoreError}</p>}
            <Button
              variant="secondary"
              size="md"
              onClick={handleLoadMore}
              disabled={isLoadingMore}
            >
              {isLoadingMore ? 'Loading more...' : 'Load More Archived Bookmarks'}
            </Button>
          </div>
        )}
      </main>

      {/* Bulk Action Bar */}
      {isBulkMode && selectedLinkIds.length > 0 && (
        <BulkActionBar
          selectedCount={selectedLinkIds.length}
          onDeselectAll={handleDeselectAll}
          onArchiveSelected={() => {}}
          onDeleteSelected={handleBulkDelete}
          isArchivedView={true}
          onUnarchiveSelected={handleBulkUnarchive}
          isPending={isPending}
        />
      )}

      {/* Modals */}
      {editingLink && (
        <EditLinkModal
          isOpen={editingLink !== null}
          onClose={() => setEditingLink(null)}
          link={editingLink}
        />
      )}

      <Modal
        isOpen={deletingLinkId !== null}
        onClose={() => setDeletingLinkId(null)}
        title="Delete Bookmark"
      >
        <div className={styles.deleteConfirmText}>
          Are you sure you want to permanently delete this bookmark? This action cannot be undone.
          {deleteError && <div className={styles.deleteError}>{deleteError}</div>}
        </div>
        <div className={styles.deleteActions}>
          <Button
            variant="ghost"
            size="md"
            onClick={() => setDeletingLinkId(null)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="md"
            onClick={handleDeleteConfirm}
            disabled={isPending}
          >
            {isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </div>
      </Modal>

      <Modal
        isOpen={tagManagerOpen}
        onClose={() => setTagManagerOpen(false)}
        title="Manage Custom Tags"
      >
        <TagManager tags={initialTags} />
      </Modal>

      <FilterSheet
        isOpen={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Archived Bookmarks"
      >
        <DomainFilter
          domains={initialDomains}
          selectedDomain={selectedDomain}
          onSelect={(dom) => {
            setSelectedDomain(dom)
            setFilterSheetOpen(false)
          }}
          totalCount={totalCount}
          isArchive={true}
          forceVertical
        />
        <TagFilter
          tags={initialTags}
          selectedTagId={selectedTagId}
          onSelectTag={(tagId) => {
            setSelectedTagId(tagId)
            setFilterSheetOpen(false)
          }}
          tagCounts={tagCounts}
          forceVertical
        />
      </FilterSheet>

      {previewLink && (
        <WebviewModal
          isOpen={previewLink !== null}
          onClose={() => setPreviewLink(null)}
          url={previewLink.url}
          title={previewLink.title}
        />
      )}

      <Modal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        title={confirmModal.title}
      >
        <div className={styles.deleteConfirmText}>
          {confirmModal.message}
        </div>
        <div className={styles.deleteActions}>
          {confirmModal.showCancel !== false && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
              disabled={isPending}
            >
              Cancel
            </Button>
          )}
          <Button
            variant={confirmModal.confirmVariant || 'primary'}
            size="md"
            onClick={() => {
              confirmModal.onConfirm()
              setConfirmModal((prev) => ({ ...prev, isOpen: false }))
            }}
            disabled={isPending}
          >
            {confirmModal.confirmText || 'Confirm'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
