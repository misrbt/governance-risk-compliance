import { useEffect, useRef, useState, type ReactNode } from 'react'

interface FadeInProps {
  children: ReactNode
  delayMs?: number
  className?: string
}

export function FadeIn({ children, delayMs = 0, className }: FadeInProps) {
  const [visible, setVisible] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    timeoutRef.current = setTimeout(() => setVisible(true), delayMs)
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [delayMs])

  return (
    <div
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(8px)',
        transition: 'opacity var(--grc-duration-base) var(--grc-ease), transform var(--grc-duration-base) var(--grc-ease)',
      }}
    >
      {children}
    </div>
  )
}
