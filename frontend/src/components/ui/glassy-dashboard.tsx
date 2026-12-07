import { motion, useReducedMotion } from 'framer-motion'
import { Beef, ChartNoAxesCombined, RefreshCw, ShoppingCart, Wheat } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { buildLegacyDashboardUrl } from '../../lib/appsScript'

type TabKey = 'master' | 'penjualan' | 'clr'

const tabs: { id: TabKey; label: string; description: string; icon: typeof Beef }[] = [
  { id: 'master', label: 'Master Data', description: 'Identitas, status, populasi, dan rekonsiliasi ternak.', icon: Beef },
  { id: 'penjualan', label: 'Penjualan', description: 'Input transaksi, laporan penjualan, ekspor, dan surat jalan.', icon: ShoppingCart },
  { id: 'clr', label: 'CLR', description: 'Operasional pakan, histori, mutasi PEN, dan laporan kandang.', icon: Wheat },
]

/**
 * Origin web app Apps Script — acuan aman untuk postMessage targetOrigin.
 * Validasi ketat: harus http(s) dan bukan scriptlet mentah (<?= ... ?>),
 * karena scriptlet yang tidak diproses membuat new URL melempar
 * SyntaxError dan mematikan seluruh shell.
 */
const legacyConfig = buildLegacyDashboardUrl(
  document.querySelector<HTMLMetaElement>('meta[name="apps-script-url"]')?.content,
  window.location.href,
)
const frameOrigin = legacyConfig.origin

/** Kirim pesan hanya ke origin Apps Script yang dikenal (bukan '*'). */
function postToFrame(frame: HTMLIFrameElement | null, message: Record<string, unknown>) {
  if (!frameOrigin) return
  frame?.contentWindow?.postMessage(message, frameOrigin)
}

export default function GlassyDashboard() {
  const [active, setActive] = useState<TabKey>('master')
  const [frameHeight, setFrameHeight] = useState('calc(100svh - 230px)')
  const [frameState, setFrameState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshFailed, setRefreshFailed] = useState(false)
  const [frameReloadKey, setFrameReloadKey] = useState(0)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const reduceMotion = useReducedMotion()
  const legacyDashboardUrl = legacyConfig.url
  const currentTab = tabs.find(tab => tab.id === active) || tabs[0]

  const sendFrameMessage = useCallback((message: Record<string, unknown>) => {
    postToFrame(frameRef.current, message)
  }, [])

  useEffect(() => {
    const handleFrameMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || !event.data) return
      // Hanya pesan dari dashboard Apps Script yang dipercaya.
      if (frameOrigin && event.origin !== frameOrigin) return
      if (event.data.type === 'cvsws-dashboard-ready') {
        setFrameState('ready')
        setRefreshing(false)
        setRefreshFailed(false)
        postToFrame(frameRef.current, { type: 'cvsws-dashboard-tab', tab: active })
      } else if (event.data.type === 'cvsws-dashboard-height') {
        const height = Number(event.data.height)
        if (Number.isFinite(height) && height > 0) setFrameHeight(`${Math.min(height, 16000)}px`)
      }
    }
    window.addEventListener('message', handleFrameMessage)
    const timeout = window.setTimeout(() => setFrameState(state => state === 'loading' ? 'error' : state), 30000)
    return () => {
      window.removeEventListener('message', handleFrameMessage)
      window.clearTimeout(timeout)
    }
  }, [active])

  const selectTab = (tab: TabKey) => {
    setActive(tab)
    sendFrameMessage({ type: 'cvsws-dashboard-tab', tab })
  }

  const refresh = () => {
    if (refreshing) return
    setRefreshing(true)
    setRefreshFailed(false)
    sendFrameMessage({ type: 'cvsws-dashboard-refresh' })
    window.setTimeout(() => {
      setRefreshing(current => {
        if (current) setRefreshFailed(true)
        return false
      })
    }, 10000)
  }

  const retry = () => {
    setFrameState('loading')
    setRefreshing(false)
    setFrameReloadKey(key => key + 1)
  }

  return <div className="gd-app">
    <div className="gd-backdrop" aria-hidden="true" />
    <div className="gd-shell">
      <header className="gd-topbar">
        <div className="gd-brand">
          <span className="brand-mark"><Beef size={20} /></span>
          <span><strong>CV.SWS</strong><small>DEPO SUBANG · MONITORING SAPI</small></span>
        </div>
        <div className="top-status"><span className="status-dot" /> DATA GOOGLE SHEETS</div>
        <div className="top-actions">
          <button
            type="button"
            className="ui-button"
            onClick={refresh}
            disabled={refreshing}
            aria-label={refreshing ? 'Sedang memuat ulang data' : 'Muat ulang data'}
          >
            <RefreshCw size={16} className={refreshing ? 'is-spinning' : ''} /><span className="refresh-label">{refreshing ? 'Memuat...' : 'Muat ulang'}</span>
          </button>
        </div>
      </header>

      <div className="gd-layout">
        <aside className="gd-sidebar">
          <p className="sidebar-label">WORKSPACE</p>
          <nav aria-label="Navigasi dashboard">
            {tabs.map(({ id, label, icon: Icon }) => <button
              className={`nav-link ${active === id ? 'is-active' : ''}`}
              key={id}
              onClick={() => selectTab(id)}
              aria-current={active === id ? 'page' : undefined}
            >
              <Icon size={18} /><span>{label}</span>
              {active === id && <motion.i layoutId="active-nav" className="active-indicator" />}
            </button>)}
          </nav>
          <div className="sidebar-bottom">
            <div className="farm-badge"><Wheat size={17} /><span><b>Peternakan</b><small>Subang, Jawa Barat</small></span></div>
            <span className="operations-note">Data dan formulir operasional tersambung ke Google Sheets.</span>
          </div>
        </aside>

        <main className="gd-main">
          <motion.div
            key={active}
            className="workspace-heading"
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
          >
            <div>
              <p className="eyebrow"><ChartNoAxesCombined size={13} /> PUSAT KENDALI · CV.SWS</p>
              <h1>{currentTab.label}</h1>
              <p className="view-subtitle">{currentTab.description}</p>
            </div>
            <span
              className={`workspace-live ${frameState === 'error' || refreshFailed ? 'is-error' : ''} ${refreshing ? 'is-loading' : ''}`}
              role="status"
              aria-live="polite"
            >
              <span className="status-dot" />{refreshing ? 'Memuat ulang...' : refreshFailed ? 'Pemuatan ulang gagal' : frameState === 'ready' ? 'Tersambung' : frameState === 'error' ? 'Gangguan' : 'Memuat...'}
            </span>
          </motion.div>

          <div className="legacy-workspace">
            {legacyDashboardUrl
              ? <iframe
                  key={frameReloadKey}
                  ref={frameRef}
                  className="legacy-workspace-frame"
                  title={`Dashboard ${currentTab.label}`}
                  src={legacyDashboardUrl}
                  style={{ height: frameHeight }}
                  onError={() => setFrameState('error')}
                  aria-label={`Fitur lengkap ${currentTab.label}`}
                />
              : <div className="frame-state error-state" role="alert">
                  <div><strong>Dashboard belum tersedia</strong><p>Bundle operasional belum tertanam. Jalankan build frontend lalu deploy ulang.</p></div>
                  <button type="button" className="ui-button ui-button-primary" onClick={retry}>Coba lagi</button>
                </div>}
          {legacyDashboardUrl && frameState === 'loading' && <div className="frame-loading" role="status" aria-live="polite">
            <RefreshCw size={18} className="is-spinning" /><span>Menyiapkan dashboard...</span>
          </div>}
          {legacyDashboardUrl && frameState === 'error' && <div className="frame-state error-state" role="alert">
            <div><strong>Dashboard tidak dapat dimuat</strong><p>Periksa koneksi Google Sheets atau coba muat ulang dashboard.</p></div>
            <button type="button" className="ui-button ui-button-primary" onClick={retry}>Coba lagi</button>
          </div>}
          </div>

          <footer className="gd-footer"><span>CV.SWS · Depo Subang</span><span>Master Data · Penjualan · CLR</span></footer>
        </main>
      </div>

      <nav className="mobile-dock" aria-label="Navigasi dashboard">
        {tabs.map(({ id, label, icon: Icon }) => <button
          className={active === id ? 'is-active' : ''}
          key={id}
          onClick={() => selectTab(id)}
          aria-current={active === id ? 'page' : undefined}
        >
          <Icon size={18} /><span>{label}</span>
          {active === id && <motion.i layoutId="mobile-nav" />}
        </button>)}
      </nav>
    </div>
  </div>
}
