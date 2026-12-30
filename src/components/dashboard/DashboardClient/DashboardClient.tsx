'use client'

import React, { useState, useTransition } from 'react'
import { SearchBar } from '../SearchBar'
import { DomainFilter, type DomainFilterItem } from '../DomainFilter'
import { LinkCard, type LinkItem } from '@/components/links/LinkCard'
import { EditLinkModal } from '@/components/links/EditLinkModal'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { deleteLinkAction, archiveLinkAction, bulkDeleteAction, bulkArchiveAction, loadMoreLinksAction } from '@/actions/link.actions'
import { BulkActionBar } from '../BulkActionBar'
import { TagManager } from '@/components/tags/TagManager'
import { type TagItem } from '@/components/tags/TagPicker'
import { useMobileUI } from '@/context/MobileUIContext'
import { FilterSheet } from '@/components/mobile/FilterSheet'
import { WebviewModal } from '@/components/links/WebviewModal'
import { SortControl, type SortOption } from '../SortControl'
import { TagFilter } from '../TagFilter'
import styles from './DashboardClient.module.css'

export interface DashboardClientProps {
  initialLinks: LinkItem[]
  initialDomains: DomainFilterItem[]
  initialTags: TagItem[]
  initialNextCursor?: string | null
  initialStats?: {
    totalCount: number
    onlineCount: number
    deadCount: number
  }
}

type HealthFilter = 'all' | 'online' | 'dead'
type ViewMode = 'grid' | 'list'

export function DashboardClient({
  initialLinks,
  initialDomains,
  initialTags,
  initialNextCursor = null,
  initialStats,
}: DashboardClientProps): React.JSX.Element {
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
  const [healthFilter, setHealthFilter] = useState<HealthFilter>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [sortOption, setSortOption] = useState<SortOption>('createdAt-desc')

  // Modals & collapse state
  const [collapsedDomains, setCollapsedDomains] = useState<Record<string, boolean>>({})
  const [editingLink, setEditingLink] = useState<LinkItem | null>(null)
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null)
  const [previewLink, setPreviewLink] = useState<LinkItem | null>(null)
  const {
    filterSheetOpen,
    setFilterSheetOpen,
    tagManagerOpen,
    setTagManagerOpen,
    setAddModalOpen,
  } = useMobileUI()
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

  // Bulk mode states
  const [isBulkMode, setIsBulkMode] = useState(false)
  const [selectedLinkIds, setSelectedLinkIds] = useState<string[]>([])

  // Workspace metrics (prefer server-side Firestore count() aggregation when provided)
  const totalCount = initialStats?.totalCount ?? links.length
  const deadCount = initialStats?.deadCount ?? links.filter((l) => l.isDead).length
  const onlineCount =
    initialStats?.onlineCount ??
    links.filter((l) => !l.isDead && l.lastChecked !== null).length

  // Calculate link counts per tag across loaded bookmarks
  const tagCounts: Record<string, number> = {}
  links.forEach((link) => {
    link.tags?.forEach((t) => {
      tagCounts[t.id] = (tagCounts[t.id] || 0) + 1
    })
  })

  // Filter links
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
    const matchesHealth =
      healthFilter === 'all'
        ? true
        : healthFilter === 'dead'
          ? link.isDead
          : !link.isDead && link.lastChecked !== null

    return matchesSearch && matchesDomain && matchesTag && matchesHealth
  })

  // Sort filtered links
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

  // Group sorted links by domain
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

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedDomain || selectedTagId || healthFilter !== 'all')
  const activeTagObj = initialTags.find((t) => t.id === selectedTagId) || null
  const activeDomainObj = initialDomains.find((d) => d.name === selectedDomain) || null

  const clearAllFilters = () => {
    setSearchQuery('')
    setSelectedDomain(null)
    setSelectedTagId(null)
    setHealthFilter('all')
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

  const handleArchiveLink = (linkId: string) => {
    startTransition(async () => {
      const res = await archiveLinkAction(linkId)
      if (!res.success) {
        setConfirmModal({
          isOpen: true,
          title: 'Archive Error',
          message: res.error || 'Failed to archive link.',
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

  const handleBulkArchive = () => {
    if (selectedLinkIds.length === 0) return
    setConfirmModal({
      isOpen: true,
      title: 'Archive Bookmarks',
      message: `Are you sure you want to archive ${selectedLinkIds.length} selected bookmarks?`,
      confirmText: 'Archive',
      confirmVariant: 'primary',
      showCancel: true,
      onConfirm: () => {
        startTransition(async () => {
          const res = await bulkArchiveAction({ linkIds: selectedLinkIds })
          if (res.success) {
            setSelectedLinkIds([])
            setIsBulkMode(false)
          } else {
            setConfirmModal({
              isOpen: true,
              title: 'Error',
              message: res.error || 'Failed to archive links.',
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
        isArchived: false,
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
        setLoadMoreError(res.error || 'Failed to load more bookmarks.')
      }
    } catch {
      setLoadMoreError('Failed to load more bookmarks.')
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
        {/* Workspace Overview KPI Strip */}
        <section className={styles.statsGrid} aria-label="Library overview">
          <button
            type="button"
            className={`${styles.statCard} ${healthFilter === 'all' ? styles.statCardActive : ''}`}
            onClick={() => setHealthFilter('all')}
          >
            <div className={styles.statTop}>
              <span className={styles.statLabel}>Total Bookmarks</span>
              <span className={`${styles.statIcon} ${styles.iconPrimary}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </span>
            </div>
            <div className={styles.statValue}>{totalCount}</div>
            <span className={styles.statSub}>{initialDomains.length} domains grouped</span>
          </button>

          <button
            type="button"
            className={`${styles.statCard} ${healthFilter === 'online' ? styles.statCardActive : ''}`}
            onClick={() => setHealthFilter(healthFilter === 'online' ? 'all' : 'online')}
          >
            <div className={styles.statTop}>
              <span className={styles.statLabel}>Verified Online</span>
              <span className={`${styles.statIcon} ${styles.iconSuccess}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            </div>
            <div className={styles.statValue}>{onlineCount}</div>
            <span className={styles.statSub}>Healthy responses</span>
          </button>

          <button
            type="button"
            className={`${styles.statCard} ${deadCount > 0 ? styles.statCardAlert : ''} ${healthFilter === 'dead' ? styles.statCardActiveError : ''}`}
            onClick={() => setHealthFilter(healthFilter === 'dead' ? 'all' : 'dead')}
          >
            <div className={styles.statTop}>
              <span className={styles.statLabel}>Dead Links</span>
              <span className={`${styles.statIcon} ${styles.iconError}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </span>
            </div>
            <div className={styles.statValue}>{deadCount}</div>
            <span className={styles.statSub}>{deadCount > 0 ? 'Click to inspect' : 'All links healthy'}</span>
          </button>

          <button
            type="button"
            className={styles.statCard}
            onClick={() => setTagManagerOpen(true)}
          >
            <div className={styles.statTop}>
              <span className={styles.statLabel}>Custom Tags</span>
              <span className={`${styles.statIcon} ${styles.iconSecondary}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
              </span>
            </div>
            <div className={styles.statValue}>{initialTags.length}</div>
            <span className={styles.statSub}>Manage labels →</span>
          </button>
        </section>

        {/* Unified Control Toolbar */}
        <div className={styles.toolbar}>
          <div className={styles.searchContainer}>
            <SearchBar value={searchQuery} onChange={setSearchQuery} />
          </div>

          <div className={styles.toolbarControls}>
            <SortControl value={sortOption} onChange={setSortOption} />

            {/* View Mode Toggle */}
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

        {/* Active Filters Strip */}
        {hasActiveFilters && (
          <div className={styles.activeFiltersBar}>
            <span className={styles.activeFiltersLabel}>
              Showing {filteredLinks.length} of {links.length}
            </span>
            <div className={styles.activePills}>
              {activeDomainObj && (
                <button type="button" className={styles.filterPill} onClick={() => setSelectedDomain(null)}>
                  <span>Domain: {activeDomainObj.displayName}</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
              {activeTagObj && (
                <button type="button" className={styles.filterPill} onClick={() => setSelectedTagId(null)}>
                  <span>Tag: {activeTagObj.name}</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
              {healthFilter !== 'all' && (
                <button type="button" className={styles.filterPill} onClick={() => setHealthFilter('all')}>
                  <span>Status: {healthFilter === 'dead' ? 'Dead Links' : 'Online'}</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
              {searchQuery.trim() && (
                <button type="button" className={styles.filterPill} onClick={() => setSearchQuery('')}>
                  <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
              <button type="button" className={styles.clearAllBtn} onClick={clearAllFilters}>
                Clear all
              </button>
            </div>
          </div>
        )}

        {/* Domain Groups or Empty State */}
        {filteredLinks.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h2 className={styles.emptyTitle}>
              {hasActiveFilters ? 'No matching bookmarks' : 'Your workspace is ready'}
            </h2>
            <p className={styles.emptyDesc}>
              {hasActiveFilters
                ? 'Try clearing a filter or adjusting your search query.'
                : 'Paste your first URL and Kumpulink will scrape its title, favicon, and group it by domain automatically.'}
            </p>
            <div className={styles.emptyAction}>
              {hasActiveFilters ? (
                <Button variant="ghost" size="md" onClick={clearAllFilters}>
                  Reset All Filters
                </Button>
              ) : (
                <Button variant="primary" size="md" onClick={() => setAddModalOpen(true)}>
                  + Add Your First Link
                </Button>
              )}
            </div>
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
                        onArchive={handleArchiveLink}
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
              {isLoadingMore ? 'Loading more...' : 'Load More Bookmarks'}
            </Button>
          </div>
        )}
      </main>

      {/* Bulk Action Bar */}
      {isBulkMode && selectedLinkIds.length > 0 && (
        <BulkActionBar
          selectedCount={selectedLinkIds.length}
          onDeselectAll={handleDeselectAll}
          onArchiveSelected={handleBulkArchive}
          onDeleteSelected={handleBulkDelete}
          isPending={isPending}
        />
      )}

      {/* Edit Link Modal */}
      {editingLink && (
        <EditLinkModal
          isOpen={editingLink !== null}
          onClose={() => setEditingLink(null)}
          link={editingLink}
        />
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deletingLinkId !== null}
        onClose={() => setDeletingLinkId(null)}
        title="Delete Bookmark"
      >
        <div className={styles.deleteConfirmText}>
          Are you sure you want to delete this bookmark? This action cannot be undone.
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

      {/* Tag Manager Modal */}
      <Modal
        isOpen={tagManagerOpen}
        onClose={() => setTagManagerOpen(false)}
        title="Manage Custom Tags"
      >
        <TagManager tags={initialTags} />
      </Modal>

      {/* Mobile Filter Sheet */}
      <FilterSheet
        isOpen={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Bookmarks"
      >
        <DomainFilter
          domains={initialDomains}
          selectedDomain={selectedDomain}
          onSelect={(dom) => {
            setSelectedDomain(dom)
            setFilterSheetOpen(false)
          }}
          totalCount={totalCount}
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

      {/* Webview Preview Modal */}
      {previewLink && (
        <WebviewModal
          isOpen={previewLink !== null}
          onClose={() => setPreviewLink(null)}
          url={previewLink.url}
          title={previewLink.title}
        />
      )}

      {/* Generic Confirmation Modal */}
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
