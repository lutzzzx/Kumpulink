'use client'

import React, { useState, useRef, useEffect } from 'react'
import styles from './SortControl.module.css'

export type SortOption =
  | 'createdAt-desc'
  | 'createdAt-asc'
  | 'title-asc'
  | 'title-desc'
  | 'updatedAt-desc'
  | 'updatedAt-asc'

export interface SortControlProps {
  value: SortOption
  onChange: (value: SortOption) => void
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'createdAt-desc', label: 'Tanggal Dibuat (Terbaru)' },
  { value: 'createdAt-asc', label: 'Tanggal Dibuat (Terlama)' },
  { value: 'title-asc', label: 'Nama (A – Z)' },
  { value: 'title-desc', label: 'Nama (Z – A)' },
  { value: 'updatedAt-desc', label: 'Tanggal Diubah (Terbaru)' },
  { value: 'updatedAt-asc', label: 'Tanggal Diubah (Terlama)' },
]

export function SortControl({ value, onChange }: SortControlProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedOption = SORT_OPTIONS.find((opt) => opt.value === value) || SORT_OPTIONS[0]

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleSelect = (optValue: SortOption) => {
    onChange(optValue)
    setIsOpen(false)
  }

  return (
    <div className={styles.sortContainer} ref={containerRef}>
      <button
        type="button"
        className={`${styles.triggerBtn} ${isOpen ? styles.triggerActive : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Urutkan daftar link"
      >
        <span className={styles.sortIcon} aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M6 12h12M9 18h6" />
          </svg>
        </span>
        <span className={styles.selectedLabel}>{selectedOption.label}</span>
        <span className={`${styles.chevronIcon} ${isOpen ? styles.chevronRotated : ''}`} aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </button>

      {isOpen && (
        <ul className={styles.dropdownMenu} role="listbox" aria-label="Pilihan pengurutan">
          {SORT_OPTIONS.map((option) => {
            const isSelected = option.value === value
            return (
              <li key={option.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`${styles.optionBtn} ${isSelected ? styles.optionSelected : ''}`}
                  onClick={() => handleSelect(option.value)}
                >
                  <span className={styles.optionLabel}>{option.label}</span>
                  {isSelected && (
                    <span className={styles.checkIcon} aria-hidden="true">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
