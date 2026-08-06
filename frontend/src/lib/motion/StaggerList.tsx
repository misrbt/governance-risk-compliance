import { Children, cloneElement, isValidElement, type CSSProperties, type ReactNode } from 'react'

interface StaggerListProps {
  children: ReactNode[]
  maxStaggerItems?: number
  staggerMs?: number
}

export function StaggerList({ children, maxStaggerItems = 8, staggerMs = 40 }: StaggerListProps) {
  const items = Children.toArray(children)
  return (
    <>
      {items.map((child, index) => {
        if (!isValidElement<{ style?: CSSProperties }>(child)) {
          return child
        }
        const delay = Math.min(index, maxStaggerItems) * staggerMs
        return cloneElement(child, {
          style: {
            ...child.props.style,
            animation: 'grc-stagger-in var(--grc-duration-base) var(--grc-ease) both',
            animationDelay: `${delay}ms`,
          },
        })
      })}
    </>
  )
}
