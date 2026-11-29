import type { HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'article' | 'section'
}

export function Card({ as: Element = 'section', className = '', ...props }: CardProps) {
  return <Element className={`glass-card ${className}`} {...props} />
}
