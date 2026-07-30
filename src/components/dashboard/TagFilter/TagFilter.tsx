'use client'

import React from 'react'
import { Chip } from '@/components/ui/Chip'
import { type TagItem } from '@/components/tags/TagPicker'
import styles from './TagFilter.module.css'

export interface TagFilterProps {
  tags: TagItem[]
  selectedTagId: string | null
  onSelectTag: (tagId: string | null) => void
  tagCounts?: Record<string, number>
  forceVertical?: boolean
}

export function TagFilter({
  tags,
  selectedTagId,
  onSelectTag,
  tagCounts = {},
  forceVertical = false,
}: TagFilterProps): React.JSX.Element | null {
  if (!tags || tags.length === 0) return null

  const totalTaggedLinks = Object.values(tagCounts).reduce((acc, count) => acc + count, 0)

  return (
    <div className={`${styles.filterContainer} ${forceVertical ? styles.forceVertical : ''}`}>
      <div className={styles.headerRow}>
        <h3 className={styles.title}>Filter by Tag</h3>
        {selectedTagId !== null && (
          <button
            type="button"
            className={styles.clearBtn}
            onClick={() => onSelectTag(null)}
            aria-label="Clear tag filter"
          >
            Clear
          </button>
        )}
      </div>

      {/* Desktop Navigation List */}
      <nav className={styles.navList}>
        <button
          type="button"
          className={`${styles.navItem} ${selectedTagId === null ? styles.active : ''}`}
          onClick={() => onSelectTag(null)}
        >
          <span className={styles.navIcon}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
          </span>
          <span className={styles.navLabel}>All Tags</span>
          <span className={styles.navBadge}>{totalTaggedLinks}</span>
        </button>

        {tags.map((tag) => {
          const count = tagCounts[tag.id] ?? 0
          const isSelected = selectedTagId === tag.id
          return (
            <button
              key={tag.id}
              type="button"
              className={`${styles.navItem} ${isSelected ? styles.active : ''}`}
              onClick={() => onSelectTag(isSelected ? null : tag.id)}
            >
              <span
                className={styles.tagColorDot}
                style={{ backgroundColor: tag.color }}
              />
              <span className={styles.navLabel}>{tag.name}</span>
              <span className={styles.navBadge}>{count}</span>
            </button>
          )
        })}
      </nav>

      {/* Mobile Chips List */}
      <div className={styles.chipsList}>
        <Chip
          variant="filter"
          selected={selectedTagId === null}
          onClick={() => onSelectTag(null)}
        >
          All Tags <span className={styles.count}>{totalTaggedLinks}</span>
        </Chip>

        {tags.map((tag) => {
          const count = tagCounts[tag.id] ?? 0
          const isSelected = selectedTagId === tag.id
          return (
            <Chip
              key={tag.id}
              variant="filter"
              selected={isSelected}
              onClick={() => onSelectTag(isSelected ? null : tag.id)}
            >
              <span
                className={styles.chipDot}
                style={{ backgroundColor: tag.color }}
              />
              {tag.name} <span className={styles.count}>{count}</span>
            </Chip>
          )
        })}
      </div>
    </div>
  )
}
