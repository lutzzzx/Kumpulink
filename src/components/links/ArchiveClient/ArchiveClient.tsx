'use client'

import React, { useState, useTransition } from 'react'
import { SearchBar } from '@/components/dashboard/SearchBar'
import { DomainFilter, type DomainFilterItem } from '@/components/dashboard/DomainFilter'
import { LinkCard, type LinkItem } from '@/components/links/LinkCard'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { deleteLinkAction, unarchiveLinkAction, bulkDeleteAction, bulkUnarchiveAction } from '@/actions/link.actions'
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
}

export function ArchiveClient({
  initialLinks,
  initialDomains,
  initialTags = []
}: ArchiveClientProps): React.JSX.Element {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null)
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null)
  const [sortOption, setSortOption] = useState<SortOption>('updatedAt-desc')
  
  // Modals state
  const [editingLink, setEditingLink] = useState<LinkItem | null>(null)
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null)
  const [previewLink, setPreviewLink] = useState<LinkItem | null>(null)
  const { filterSheetOpen, setFilterSheetOpen, tagManagerOpen, setTagManagerOpen } = useMobileUI()
  const [isPending, startTransition] = useTransition()
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Custom confirmation/alert modal state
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

  // Calculate link counts per tag for archived links
  const tagCounts: Record<string, number> = {}
  initialLinks.forEach((link) => {
    link.tags?.forEach((t) => {
      tagCounts[t.id] = (tagCounts[t.id] || 0) + 1
    })
  })

  // Filter links on query, domain selection, and tag selection
  const filteredLinks = initialLinks.filter((link) => {
    const matchesSearch =
      link.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (link.description?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      link.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
      link.domain.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (link.tags?.some(tag => tag.name.toLowerCase().includes(searchQuery.toLowerCase())) || false)

    const matchesDomain = selectedDomain ? link.domain.name === selectedDomain : true

    const matchesTag = selectedTagId
      ? link.tags?.some((t) => t.id === selectedTagId) || false
      : true

    return matchesSearch && matchesDomain && matchesTag
  })

  // Sort filtered links based on sortOption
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
          faviconUrl: link.faviconUrl
        },
        links: []
      }
    }
    groupedLinks[dName].links.push(link)
  })

  // Find actual display names from domain records
  Object.keys(groupedLinks).forEach((key) => {
    const domainRecord = initialDomains.find(d => d.name === key)
    if (domainRecord) {
      groupedLinks[key].domain.displayName = domainRecord.displayName
      groupedLinks[key].domain.faviconUrl = domainRecord.faviconUrl
    }
  })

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
        alert(res.error || 'Failed to unarchive link.')
      }
    })
  }

  const handleSelectLink = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedLinkIds(prev => [...prev, id])
    } else {
      setSelectedLinkIds(prev => prev.filter(item => item !== id))
    }
  }

  const handleDeselectAll = () => {
    setSelectedLinkIds([])
  }

  const handleBulkUnarchive = () => {
    if (selectedLinkIds.length === 0) return
    setConfirmModal({
      isOpen: true,
      title: 'Unarchive Bookmarks',
      message: `Are you sure you want to unarchive ${selectedLinkIds.length} bookmarks?`,
      confirmText: 'Unarchive',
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
              message: res.error || 'Failed to unarchive links.',
              confirmText: 'OK',
              confirmVariant: 'primary',
              showCancel: false,
              onConfirm: () => {},
            })
          }
        })
      }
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
      }
    })
  }

  const toggleBulkMode = () => {
    setIsBulkMode(!isBulkMode)
    setSelectedLinkIds([])
  }

  return (
    <div className={styles.dashboardLayout}>
      {/* Sidebar Filter */}
      <aside className={styles.sidebar}>
        <DomainFilter
          domains={initialDomains}
          selectedDomain={selectedDomain}
          onSelect={setSelectedDomain}
          totalCount={initialLinks.length}
          isArchive={true}
        />
        <TagFilter
          tags={initialTags}
          selectedTagId={selectedTagId}
          onSelectTag={setSelectedTagId}
          tagCounts={tagCounts}
        />
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        <div className={styles.toolbar}>
          <div className={styles.searchContainer}>
            <SearchBar value={searchQuery} onChange={setSearchQuery} />
          </div>
          <SortControl value={sortOption} onChange={setSortOption} />
          <div className={styles.toolbarActions}>
            <Button
              variant={isBulkMode ? 'primary' : 'ghost'}
              size="md"
              onClick={toggleBulkMode}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: 6 }}>
                <path d="M9 11l3 3L22 4"/>
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
              </svg>
              {isBulkMode ? 'Cancel Selection' : 'Select Bookmarks'}
            </Button>
          </div>
        </div>

        {filteredLinks.length === 0 ? (
          <div className={styles.emptyState}>
            <h2 className={styles.emptyTitle}>No Archived Links Found</h2>
            <p>
              {searchQuery
                ? 'Try adjusting your search keywords or tags.'
                : 'Bookmarks you archive will appear here.'}
            </p>
          </div>
        ) : (
          Object.keys(groupedLinks).map((domainKey) => {
            const group = groupedLinks[domainKey]
            return (
              <section key={domainKey} className={styles.domainSection}>
                <div className={styles.domainHeader}>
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
                    <div className={`${styles.domainFavicon} ${styles.faviconPlaceholder}`}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10"/>
                      </svg>
                    </div>
                  )}
                  <h2 className={styles.domainTitle}>
                    {group.domain.displayName}{' '}
                    <span className={styles.domainCount}>
                      ({group.links.length})
                    </span>
                  </h2>
                </div>
                <div className={styles.linksGrid}>
                  {group.links.map((link) => (
                    <LinkCard
                      key={link.id}
                      link={link}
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
              </section>
            )
          })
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
        title="Delete Link"
      >
        <div className={styles.deleteConfirmText}>
          Are you sure you want to delete this bookmark? This action cannot be undone.
          {deleteError && (
            <div className={styles.deleteError}>
              {deleteError}
            </div>
          )}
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
        <TagManager />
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
          totalCount={initialLinks.length}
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

      {/* Webview Preview Modal */}
      {previewLink && (
        <WebviewModal
          isOpen={previewLink !== null}
          onClose={() => setPreviewLink(null)}
          url={previewLink.url}
          title={previewLink.title}
        />
      )}
      {/* Generic Confirmation / Alert Modal */}
      <Modal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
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
              onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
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
              setConfirmModal(prev => ({ ...prev, isOpen: false }))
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
