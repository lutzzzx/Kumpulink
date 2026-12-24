import React from 'react'
import styles from './Tooltip.module.css'

export interface TooltipProps {
  content: string
  align?: 'center' | 'left' | 'right'
  children: React.ReactNode
}

export function Tooltip({
  content,
  align = 'center',
  children,
}: TooltipProps): React.JSX.Element {
  const alignClass =
    align === 'right'
      ? styles.alignRight
      : align === 'left'
        ? styles.alignLeft
        : styles.alignCenter

  return (
    <div className={styles.tooltipWrapper}>
      {children}
      <div className={`${styles.tooltipBox} ${alignClass}`} role="tooltip">
        {content}
      </div>
    </div>
  )
}
