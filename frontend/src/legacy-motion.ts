import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/**
 * CV.SWS Ranch Premium - motion engine
 * GSAP-driven choreography for the Apps Script dashboard shell.
 * Every entry point is idempotent and disabled under prefers-reduced-motion.
 */

type DashboardTab = 'master' | 'penjualan' | 'clr'

declare global {
  interface Window {
    animateDashboardTab?: (tabKey: DashboardTab) => void
    animateDashboardContent?: (tabKey: DashboardTab) => void
  }
}

gsap.registerPlugin(ScrollTrigger)

const media = window.matchMedia('(prefers-reduced-motion: reduce)')
let reduced = media.matches
const EASE = 'power3.out'
const EASE_SOFT = 'power2.out'
const tabTriggers: Partial<Record<DashboardTab, ScrollTrigger[]>> = {}
let progressBar: HTMLDivElement | null = null
let progressTrigger: ScrollTrigger | null = null

const q = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)
const qa = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(selector))
const visible = (el: Element) => el.getClientRects().length > 0

/* ------------------------------------------------------------------ *
 * Shell entrance - header, sidebar rail, page heading
 * ------------------------------------------------------------------ */

function animateShell() {
  if (reduced) return
  const tl = gsap.timeline({ defaults: { ease: EASE, duration: 0.6 } })
  const header = q('header.sticky')
  const pageHead = q('#pageTitle')?.closest('section')
  const sidebar = q('#workspaceSidebar')
  const navItems = qa('#workspaceSidebar .nav-item')

  if (header) tl.from(header, { y: -14, opacity: 0 }, 0)
  if (pageHead) {
    const targets = [q('#pageTitle', pageHead), q('#pageSubtitle', pageHead), q('#statusInfo', pageHead)].filter(
      (el): el is HTMLElement => Boolean(el),
    )
    if (targets.length) tl.from(targets, { y: 12, opacity: 0, stagger: 0.06 }, 0.06)
  }
  if (sidebar) tl.from(sidebar, { x: -18, opacity: 0 }, 0.04)
  if (navItems.length) tl.from(navItems, { x: -10, opacity: 0, stagger: 0.045 }, 0.12)
  const footer = q('.workspace-sidebar-footer')
  if (footer) tl.from(footer, { opacity: 0, y: 8 }, 0.3)
}

/* ------------------------------------------------------------------ *
 * Hero context bar
 * ------------------------------------------------------------------ */

function animateHero(tabKey: DashboardTab) {
  if (reduced) return
  const hero = q(`#tab-${tabKey} .dashboard-hero`)
  if (!hero) return
  const parts = qa('.dashboard-hero-kicker, .dashboard-hero h3, .dashboard-hero p', hero)
  const mark = q('.dashboard-hero-mark', hero)
  const tl = gsap.timeline({ defaults: { ease: EASE, duration: 0.55 } })
  tl.from(hero, { opacity: 0, y: 14 }, 0)
  if (parts.length) tl.from(parts, { y: 12, opacity: 0, stagger: 0.07 }, 0.08)
  if (mark) tl.from(mark, { scale: 0.86, rotate: -8, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, 0.12)
}

/* ------------------------------------------------------------------ *
 * Scroll reveal, per tab
 * ------------------------------------------------------------------ */

function killTabReveals(tabKey: DashboardTab) {
  const triggers = tabTriggers[tabKey]
  if (!triggers) return
  triggers.forEach(trigger => trigger.kill())
  tabTriggers[tabKey] = []
}

function revealTab(tabKey: DashboardTab) {
  if (reduced) return
  killTabReveals(tabKey)
  const panel = q(`#tab-${tabKey}`)
  if (!panel) return

  const cards = qa('section, .sales-date-group, .clr-pen-card, #container-master > div', panel).filter(
    el => visible(el) && !el.classList.contains('dashboard-hero'),
  )
  const unique = Array.from(new Set(cards))
  if (!unique.length) return

  tabTriggers[tabKey] = ScrollTrigger.batch(unique, {
    start: 'top 92%',
    once: true,
    onEnter: batch => {
      gsap.from(batch, {
        y: 18,
        opacity: 0,
        duration: 0.55,
        ease: EASE,
        stagger: 0.055,
        overwrite: 'auto',
        clearProps: 'transform,opacity',
      })
    },
  })
  ScrollTrigger.refresh()
}

/* ------------------------------------------------------------------ *
 * Public hooks used by switchTab()
 * ------------------------------------------------------------------ */

function animateDashboardTab(tabKey: DashboardTab) {
  if (reduced) return
  const panel = q(`#tab-${tabKey}`)
  if (!panel) return
  gsap.fromTo(
    panel,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.4, ease: EASE, clearProps: 'transform,opacity' },
  )
  animateHero(tabKey)
  revealTab(tabKey)
}

function animateDashboardContent(tabKey: DashboardTab) {
  if (reduced) return
  const selectors: Record<DashboardTab, string> = {
    master: '#container-master > div',
    penjualan: '#container-penjualan .sales-date-group',
    clr: '#container-clr .clr-pen-card',
  }
  const content = qa(selectors[tabKey]).filter(visible).slice(0, 12)
  if (!content.length) return
  gsap.from(content, {
    y: 8,
    opacity: 0,
    duration: 0.36,
    ease: EASE_SOFT,
    stagger: 0.03,
    overwrite: 'auto',
    clearProps: 'transform,opacity',
  })
}

/* ------------------------------------------------------------------ *
 * Counter roll-up for headline metrics
 * ------------------------------------------------------------------ */

/**
 * Parse a metric label into a number. Indonesian formatting uses "." as the
 * thousands separator and "," as the decimal mark, so "1.284" is 1284 and
 * "1.284,5" is 1284.5 - never 1.284.
 */
function parseMetric(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.,-]/g, '')
  if (!cleaned) return null
  let normalized: string
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.')
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '')
  } else {
    normalized = cleaned
  }
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}

function countUp(element: HTMLElement) {
  if (reduced) return
  // The MutationObserver below also fires for our own tween frames, so a busy
  // flag is what stops the roll-up from restarting itself every tick.
  if (element.dataset.rpBusy === '1') return
  const raw = element.textContent?.trim() ?? ''
  const target = parseMetric(raw)
  if (!raw || target === null || target === 0) return
  if (element.dataset.rpCounted === raw) return
  element.dataset.rpCounted = raw
  element.dataset.rpBusy = '1'
  const proxy = { value: 0 }
  const fractionDigits = /,\d+$/.test(raw) ? 1 : 0
  gsap.to(proxy, {
    value: target,
    duration: Math.min(1.1, 0.45 + Math.log10(target + 1) * 0.22),
    ease: 'power2.out',
    onUpdate: () => {
      element.textContent = proxy.value.toLocaleString('id-ID', {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      })
    },
    onComplete: () => {
      element.textContent = raw
      delete element.dataset.rpBusy
    },
  })
}

function watchCounters() {
  if (reduced) return
  ;['masterReady', 'masterSold', 'clrA', 'clrB', 'clrC', 'clrD'].forEach(id => {
    const element = q(`#${id}`)
    if (!element) return
    countUp(element)
    new MutationObserver(() => countUp(element)).observe(element, {
      childList: true,
      characterData: true,
      subtree: true,
    })
  })
}

/* ------------------------------------------------------------------ *
 * Loader exit
 * ------------------------------------------------------------------ */

function watchLoader() {
  const loader = q('#ranchLoader')
  if (!loader) return
  const dismiss = () => {
    if (reduced) {
      loader.style.display = 'none'
      return
    }
    const copy = qa('#ranchLoader p, #ranchLoader h1, #ranchLoader div', loader)
    gsap
      .timeline({
        onComplete: () => {
          loader.style.display = 'none'
        },
      })
      .to('.ranch-walking-cow', { x: 40, opacity: 0, duration: 0.45, ease: 'power2.in' }, 0)
      .to(copy, { y: -10, opacity: 0, duration: 0.35, stagger: 0.02, ease: EASE_SOFT }, 0)
      .to(loader, { opacity: 0, duration: 0.5, ease: 'power2.inOut' }, 0.16)
    animateShell()
  }
  if (loader.classList.contains('is-done')) {
    dismiss()
    return
  }
  const observer = new MutationObserver(() => {
    if (!loader.classList.contains('is-done')) return
    observer.disconnect()
    dismiss()
  })
  observer.observe(loader, { attributes: true, attributeFilter: ['class'] })
}

/* ------------------------------------------------------------------ *
 * Scroll progress rail
 * ------------------------------------------------------------------ */

function buildProgressRail() {
  if (reduced || progressBar) return
  progressBar = document.createElement('div')
  progressBar.id = 'rpProgress'
  progressBar.setAttribute('aria-hidden', 'true')
  document.body.append(progressBar)
  gsap.set(progressBar, { scaleX: 0, transformOrigin: 'left center' })
  progressTrigger = ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: self => {
      gsap.to(progressBar, { scaleX: self.progress, duration: 0.25, ease: 'none', overwrite: true })
    },
  })
}

/* ------------------------------------------------------------------ *
 * Micro-interactions
 * ------------------------------------------------------------------ */

function bindMicroInteractions() {
  if (reduced) return

  qa<HTMLElement>('#workspaceSidebar .nav-item').forEach(item => {
    const shift = gsap.quickTo(item, 'x', { duration: 0.35, ease: 'power3.out' })
    item.addEventListener('pointerenter', () => shift(3))
    item.addEventListener('pointerleave', () => shift(0))
  })

  qa<HTMLElement>('.dashboard-hero-mark').forEach(mark => {
    const rotate = gsap.quickTo(mark, 'rotate', { duration: 0.6, ease: 'power3.out' })
    const lift = gsap.quickTo(mark, 'y', { duration: 0.6, ease: 'power3.out' })
    const hero = mark.closest('.dashboard-hero')
    hero?.addEventListener('pointermove', event => {
      const pointer = event as PointerEvent
      const rect = hero.getBoundingClientRect()
      const ratio = (pointer.clientX - rect.left) / rect.width - 0.5
      rotate(4 + ratio * 10)
      lift(-Math.abs(ratio) * 3)
    })
    hero?.addEventListener('pointerleave', () => {
      rotate(4)
      lift(0)
    })
  })

  const refresh = q('#refreshButton')
  refresh?.addEventListener('click', () => {
    gsap.fromTo(refresh, { rotate: 0 }, { rotate: 360, duration: 0.9, ease: 'power2.inOut' })
    gsap.fromTo(
      'main.mx-auto',
      { opacity: 0.5 },
      { opacity: 1, duration: 0.5, delay: 0.2, ease: EASE_SOFT, clearProps: 'opacity' },
    )
  })

  qa<HTMLElement>('#tab-clr nav[aria-label="Tab CLR"] button').forEach(button => {
    button.addEventListener('click', () => {
      const panels = ['clrOperationsPanel', 'clrShipmentChartPanel', 'clrFeedingReportPanel']
        .map(id => q(`#${id}`))
        .filter((panel): panel is HTMLElement => panel !== null && visible(panel))
      const active = panels[0]
      if (!active) return
      gsap.fromTo(
        active,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.4, ease: EASE, clearProps: 'transform,opacity' },
      )
    })
  })
}

/* ------------------------------------------------------------------ *
 * Modals
 * ------------------------------------------------------------------ */

function bindModals() {
  if (reduced) return
  ;['detailModal', 'salesDeliveryModal'].forEach(id => {
    const modal = q(`#${id}`)
    if (!modal) return
    const card = modal.querySelector<HTMLElement>(':scope > div')
    new MutationObserver(() => {
      const open = !modal.classList.contains('hidden') && visible(modal)
      if (!open || !card) return
      gsap.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: EASE_SOFT, overwrite: 'auto' })
      gsap.fromTo(
        card,
        { opacity: 0, y: 24, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out', overwrite: 'auto' },
      )
    }).observe(modal, { attributes: true, attributeFilter: ['class'] })
  })
}

/* ------------------------------------------------------------------ *
 * Boot
 * ------------------------------------------------------------------ */

function boot() {
  buildProgressRail()
  watchLoader()
  watchCounters()
  bindMicroInteractions()
  bindModals()
  animateHero('master')
  revealTab('master')
  ScrollTrigger.refresh()
}

window.animateDashboardTab = animateDashboardTab
window.animateDashboardContent = animateDashboardContent

media.addEventListener('change', event => {
  reduced = event.matches
  if (!reduced) return
  ScrollTrigger.getAll().forEach(trigger => trigger.kill())
  progressTrigger?.kill()
  progressTrigger = null
  progressBar?.remove()
  progressBar = null
})

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true })
} else {
  boot()
}
