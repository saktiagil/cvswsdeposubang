import { animate, inView, stagger } from 'framer-motion/dom'

type DashboardTab = 'master' | 'penjualan' | 'clr'

declare global {
  interface Window {
    animateDashboardTab?: (tabKey: DashboardTab) => void
    animateDashboardContent?: (tabKey: DashboardTab) => void
  }
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const easing = [0.22, 1, 0.36, 1] as const

function animateDashboardTab(tabKey: DashboardTab) {
  if (reducedMotion) return
  const panel = document.getElementById(`tab-${tabKey}`)
  if (!panel) return
  animate(panel, { opacity: [0, 1], y: [9, 0] }, { duration: 0.38, ease: easing })
  const cards = Array.from(panel.querySelectorAll<HTMLElement>(':scope > aside > section, :scope > section > section'))
    .filter(card => card.getClientRects().length > 0)
    .slice(0, 8)
  if (cards.length) {
    animate(cards, { opacity: [0, 1], y: [7, 0] }, {
      duration: 0.34,
      delay: stagger(0.04),
      ease: easing,
    })
  }
}

function animateDashboardContent(tabKey: DashboardTab) {
  if (reducedMotion) return
  const selectors: Record<string, string> = {
    master: '#container-master > div',
    penjualan: '#container-penjualan .sales-date-group',
    clr: '#container-clr .clr-pen-card',
  }
  const content = Array.from(document.querySelectorAll<HTMLElement>(selectors[tabKey]))
    .filter(element => element.getClientRects().length > 0)
    .slice(0, 10)
  if (content.length) {
    animate(content, { opacity: [0, 1], y: [6, 0] }, {
      duration: 0.3,
      delay: stagger(0.025),
      ease: easing,
    })
  }
}

window.animateDashboardTab = animateDashboardTab
window.animateDashboardContent = animateDashboardContent

document.addEventListener('DOMContentLoaded', () => {
  if (reducedMotion) return
  animate('header.sticky', { opacity: [0, 1], y: [-8, 0] }, { duration: 0.42, ease: easing })
  animate('#workspaceSidebar', { opacity: [0, 1], x: [-10, 0] }, {
    duration: 0.42,
    delay: 0.06,
    ease: easing,
  })
  inView(
    '#tab-master > aside > section, #tab-master > section > section, #tab-penjualan > aside > section, #tab-clr > aside > section',
    element => {
      animate(element, { opacity: [0, 1], y: [8, 0] }, { duration: 0.34, ease: easing })
    },
    { margin: '0px 0px -40px 0px' },
  )
  animateDashboardTab('master')
})
