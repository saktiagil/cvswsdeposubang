import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Activity, ArrowRight, Beef, Boxes, ChartNoAxesCombined, ClipboardList,
  ChevronLeft, ChevronRight, CircleAlert, Clock3, Filter, LayoutDashboard,
  RefreshCw, Search, ShoppingCart, Wheat,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from './button'
import { Card } from './card'
import {
  formatNumber, loadSheet, numberValue, valueFor, type SheetTable, type TabKey,
} from '../../lib/sheets'

type ViewKey = 'overview' | 'operasional' | TabKey
type LoadState = 'loading' | 'ready' | 'error'

const tabs: { id: ViewKey; label: string; short: string; icon: typeof Beef }[] = [
  { id: 'overview', label: 'Ikhtisar', short: 'Ikhtisar', icon: LayoutDashboard },
  { id: 'operasional', label: 'Operasional', short: 'Operasi', icon: ClipboardList },
  { id: 'master', label: 'Master Data', short: 'Master', icon: Beef },
  { id: 'penjualan', label: 'Penjualan', short: 'Jual', icon: ShoppingCart },
  { id: 'clr', label: 'CLR', short: 'CLR', icon: Wheat },
]

const columns: Record<TabKey, { label: string; keys: string[] }[]> = {
  master: [
    { label: 'Eartag', keys: ['eartag', 'notel'] },
    { label: 'Status', keys: ['status'] },
    { label: 'PEN', keys: ['pen'] },
    { label: 'Shipment', keys: ['shipment'] },
    { label: 'Bobot awal', keys: ['bobot awal', 'initial weight'] },
    { label: 'ADG', keys: ['adg'] },
  ],
  penjualan: [
    { label: 'Tanggal panen', keys: ['tanggal panen', 'harvest date'] },
    { label: 'Eartag', keys: ['eartag'] },
    { label: 'Bobot panen', keys: ['bobot panen', 'harvest weight'] },
    { label: 'PEN', keys: ['pen'] },
    { label: 'Shipment', keys: ['shipment'] },
    { label: 'Tujuan', keys: ['tujuan', 'destination'] },
  ],
  clr: [
    { label: 'Eartag', keys: ['eartag', 'notel'] },
    { label: 'PEN', keys: ['pen'] },
    { label: 'Shipment', keys: ['shipment', 'ship'] },
    { label: 'HDS', keys: ['hds'] },
    { label: 'AVG WG', keys: ['avg wg'] },
    { label: 'Ration', keys: ['ration'] },
  ],
}

function recordKey(table: SheetTable, row: string[]): string {
  return valueFor(table.headers, row, 'eartag', 'notel') ||
    valueFor(table.headers, row, 'nomer surat jalan') ||
    `${row.join('-')}-${row.length}`
}

function DashboardTable({ tab, table, query }: { tab: TabKey; table: SheetTable; query: string }) {
  const fields = columns[tab]
  const filtered = useMemo(() => table.rows.filter(row =>
    fields.some(field => valueFor(table.headers, row, ...field.keys).toLowerCase().includes(query.toLowerCase())),
  ), [fields, query, table])
  const [paging, setPaging] = useState({ scope: '', page: 0 })
  const pageSize = 50
  const pageScope = `${tab}:${query}`
  const page = paging.scope === pageScope ? paging.page : 0
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize)

  return <>
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr>{fields.map(field => <th key={field.label}>{field.label}</th>)}</tr></thead>
        <tbody>
          {visible.map((row, index) => <motion.tr
            key={`${recordKey(table, row)}-${page * pageSize + index}`}
            initial={{ opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: Math.min(index * 0.008, 0.18) }}
          >
            {fields.map(field => <td key={field.label}>{valueFor(table.headers, row, ...field.keys) || '—'}</td>)}
          </motion.tr>)}
        </tbody>
      </table>
      {!visible.length && <p className="empty-note">Tidak ada baris yang cocok dengan pencarian.</p>}
    </div>
    <div className="pager">
      <span>{filtered.length ? `${formatNumber(page * pageSize + 1)}–${formatNumber(Math.min((page + 1) * pageSize, filtered.length))}` : '0'} dari {formatNumber(filtered.length)} baris</span>
      <div>
        <Button aria-label="Halaman sebelumnya" disabled={page === 0} onClick={() => setPaging({ scope: pageScope, page: Math.max(0, page - 1) })}><ChevronLeft size={16} /></Button>
        <span>Halaman {page + 1} / {pageCount}</span>
        <Button aria-label="Halaman berikutnya" disabled={page >= pageCount - 1} onClick={() => setPaging({ scope: pageScope, page: Math.min(pageCount - 1, page + 1) })}><ChevronRight size={16} /></Button>
      </div>
    </div>
  </>
}

function summaryFor(tab: TabKey, table?: SheetTable) {
  if (!table) return { total: 0, ready: 0, sold: 0, groups: 0, weight: 0 }
  const rows = table.rows
  const statuses = rows.map(row => valueFor(table.headers, row, 'status').toLowerCase())
  const ready = statuses.filter(status => status === 'ready').length
  const sold = statuses.filter(status => status === 'sold').length
  const weightKey = tab === 'penjualan' ? ['bobot panen', 'harvest weight'] : ['bobot awal', 'initial weight']
  const weight = rows.reduce((total, row) => total + (numberValue(valueFor(table.headers, row, ...weightKey)) || 0), 0)
  const groups = new Set(rows.map(row => valueFor(table.headers, row, tab === 'clr' ? 'pen' : 'shipment')).filter(Boolean))
  return { total: rows.length, ready, sold, groups: groups.size, weight }
}

function StatCard({ label, value, note, icon: Icon, tone }: {
  label: string; value: string; note: string; icon: typeof Beef; tone: string
}) {
  return <motion.div whileHover={{ y: -3 }} transition={{ duration: 0.16 }}>
    <Card className={`stat-card stat-${tone}`}>
      <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={17} /></span></div>
      <strong>{value}</strong>
      <small>{note}</small>
    </Card>
  </motion.div>
}

export default function GlassyDashboard() {
  const [active, setActive] = useState<ViewKey>('overview')
  const [data, setData] = useState<Partial<Record<TabKey, SheetTable>>>({})
  const [states, setStates] = useState<Record<TabKey, LoadState>>({ master: 'loading', penjualan: 'loading', clr: 'loading' })
  const [errors, setErrors] = useState<Partial<Record<TabKey, string>>>({})
  const [query, setQuery] = useState('')
  const [refresh, setRefresh] = useState(0)
  const reduceMotion = useReducedMotion()

  const reload = useCallback(async () => {
    const requested: TabKey[] = ['master', 'penjualan', 'clr']
    setStates({ master: 'loading', penjualan: 'loading', clr: 'loading' })
    setErrors({})
    await Promise.all(requested.map(async tab => {
      try {
        const table = await loadSheet(tab)
        setData(current => ({ ...current, [tab]: table }))
        setStates(current => ({ ...current, [tab]: 'ready' }))
      } catch (error) {
        setErrors(current => ({ ...current, [tab]: error instanceof Error ? error.message : 'Gagal memuat data.' }))
        setStates(current => ({ ...current, [tab]: 'error' }))
      }
    }))
  }, [])

  useEffect(() => { void reload() }, [reload, refresh])

  const summaries = {
    master: summaryFor('master', data.master),
    penjualan: summaryFor('penjualan', data.penjualan),
    clr: summaryFor('clr', data.clr),
  }
  const currentTab = active === 'master' || active === 'penjualan' || active === 'clr' ? active : undefined
  const currentTable = currentTab ? data[currentTab] : undefined
  const currentState = currentTab ? states[currentTab] : 'ready'
  const operationalHtml = useMemo(() => {
    const encoded = document.getElementById('operational-html')?.textContent
    if (!encoded) return ''
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0))
    return new TextDecoder('utf-8').decode(bytes)
  }, [])
  const operationalView = () => <Card className="operations-card">
    <div className="operations-heading">
      <div>
        <span className="section-kicker">FITUR LENGKAP</span>
        <h2>Operasional peternakan</h2>
        <p>Input penjualan, pencatatan pakan, mutasi PEN, laporan, dan fitur lainnya.</p>
      </div>
      <a className="legacy-link" href={`${document.querySelector<HTMLMetaElement>('meta[name="apps-script-url"]')?.content || ''}?legacy=1`} target="_blank" rel="noreferrer">
        Buka di tab baru <ArrowRight size={15} />
      </a>
    </div>
    {operationalHtml
      ? <iframe className="operations-frame" title="Fitur operasional peternakan" srcDoc={operationalHtml} />
      : <div className="error-state"><CircleAlert size={18} /><div><strong>Fitur operasional belum tersedia</strong><p>Build ulang dashboard Apps Script agar halaman operasional dapat dimuat.</p></div></div>}
  </Card>

  return <div className="gd-app">
    <div className="gd-backdrop" aria-hidden="true" />
    <div className="gd-shell">
      <header className="gd-topbar">
        <a className="gd-brand" href="#overview" onClick={event => { event.preventDefault(); setActive('overview') }}>
          <span className="brand-mark"><Beef size={20} /></span>
          <span><strong>CV.SWS</strong><small>DEPO SUBANG · MONITORING SAPI</small></span>
        </a>
        <div className="top-status"><span className="status-dot" /> DATA GOOGLE SHEETS</div>
        <div className="top-actions">
          <Button aria-label="Muat ulang data" onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} /></Button>
          <Button onClick={() => { setActive('operasional'); setQuery('') }}><ClipboardList size={15} /> Operasional</Button>
        </div>
      </header>

      <div className="gd-layout">
        <aside className="gd-sidebar">
          <p className="sidebar-label">WORKSPACE</p>
          <nav aria-label="Navigasi dashboard">
            {tabs.map(({ id, label, icon: Icon }) => <button
              className={`nav-link ${active === id ? 'is-active' : ''}`}
              key={id}
              onClick={() => { setActive(id); setQuery('') }}
              aria-current={active === id ? 'page' : undefined}
            >
              <Icon size={18} /><span>{label}</span>{active === id && <motion.i layoutId="active-nav" className="active-indicator" />}
            </button>)}
          </nav>
          <div className="sidebar-bottom">
            <div className="farm-badge"><Wheat size={17} /><span><b>Peternakan</b><small>Subang, Jawa Barat</small></span></div>
            <span className="operations-note">Seluruh formulir dan laporan tersedia di tab Operasional.</span>
          </div>
        </aside>

        <main className="gd-main">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={active}
              className="view"
              initial={reduceMotion ? false : { opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6, filter: 'blur(3px)' }}
              transition={{ duration: reduceMotion ? 0 : 0.23, ease: 'easeOut' }}
            >
              <div className="view-heading">
                <div>
                  <p className="eyebrow"><Activity size={13} /> PUSAT KENDALI · CV.SWS</p>
                  <h1>{active === 'overview' ? 'Kondisi peternakan' : tabs.find(tab => tab.id === active)?.label}</h1>
                  <p className="view-subtitle">{active === 'overview'
                    ? 'Ringkasan terkini dari spreadsheet operasional.'
                    : active === 'operasional'
                      ? 'Akses formulir, pencatatan, dan laporan lengkap.'
                      : `Data aktual dari sheet ${currentTable?.sheetName || currentTab}.`}</p>
                </div>
                <div className="view-tools">
                  {active !== 'overview' && active !== 'operasional' && <label className="search-field"><Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari data..." aria-label="Cari data" /><Filter size={14} /></label>}
                  {currentTable && <span className="row-count">{formatNumber(currentTable.rows.length)} baris</span>}
                </div>
              </div>

              {active === 'operasional' ? operationalView() : active === 'overview' ? <>
                <div className="hero-panel">
                  <div className="hero-copy"><span>MONITORING HARIAN</span><h2>Merawat data.<br /><em>Menjaga ternak.</em></h2><p>Identitas, penjualan, dan operasional pakan dalam satu ruang kendali.</p></div>
                  <div className="hero-art" aria-hidden="true"><div className="hero-sun" /><div className="hero-hill hill-back" /><div className="hero-hill hill-front" /><Beef size={92} strokeWidth={1.1} /></div>
                </div>
                <div className="stats-grid">
                  <StatCard label="Master ternak" value={states.master === 'ready' ? formatNumber(summaries.master.total) : '—'} note={`${formatNumber(summaries.master.groups)} shipment`} icon={Beef} tone="forest" />
                  <StatCard label="Status READY" value={states.master === 'ready' ? formatNumber(summaries.master.ready) : '—'} note={states.master === 'ready' ? `${formatNumber(summaries.master.sold)} terjual` : 'Data status'} icon={Boxes} tone="sage" />
                  <StatCard label="Catatan penjualan" value={states.penjualan === 'ready' ? formatNumber(summaries.penjualan.total) : '—'} note={states.penjualan === 'ready' ? `${formatNumber(summaries.penjualan.groups)} shipment/tujuan` : 'Data transaksi'} icon={ShoppingCart} tone="copper" />
                  <StatCard label="PEN terpantau" value={states.clr === 'ready' ? formatNumber(summaries.clr.groups) : '—'} note={states.clr === 'ready' ? `${formatNumber(summaries.clr.total)} baris CLR` : 'Data operasional'} icon={ChartNoAxesCombined} tone="teal" />
                </div>
                <div className="overview-grid">
                  <Card className="overview-card">
                    <div className="card-heading"><div><span className="section-kicker">POPULASI</span><h2>Ringkasan ternak</h2></div><Beef size={19} /></div>
                    <div className="population-summary">
                      <div><strong>{states.master === 'ready' ? formatNumber(summaries.master.ready) : '—'}</strong><span>Ready</span></div>
                      <div><strong>{states.master === 'ready' ? formatNumber(summaries.master.sold) : '—'}</strong><span>Sold</span></div>
                      <div><strong>{states.master === 'ready' ? formatNumber(summaries.master.total) : '—'}</strong><span>Total catatan</span></div>
                    </div>
                    {states.master === 'ready' && <div className="population-track"><motion.span initial={{ scaleX: 0 }} animate={{ scaleX: summaries.master.total ? summaries.master.ready / summaries.master.total : 0 }} style={{ transformOrigin: 'left' }} /></div>}
                    <p className="card-note">Status dihitung langsung dari kolom Master Data.</p>
                  </Card>
                  <Card className="overview-card">
                    <div className="card-heading"><div><span className="section-kicker">OPERASIONAL</span><h2>Data tersambung</h2></div><Clock3 size={19} /></div>
                    {(['master', 'penjualan', 'clr'] as TabKey[]).map(tab => <div className="source-row" key={tab}>
                      <span className={`source-light ${states[tab]}`} /><span>{tab === 'master' ? 'Master Data' : tab === 'penjualan' ? 'Penjualan' : 'CLR'}</span>
                      <strong>{states[tab] === 'ready' ? `${formatNumber(summaries[tab].total)} baris` : states[tab] === 'error' ? 'Gagal' : 'Memuat'}</strong>
                    </div>)}
                    <p className="card-note">Ringkasan memakai data live, bukan angka contoh.</p>
                  </Card>
                </div>
                <div className="overview-actions"><button type="button" className="legacy-link" onClick={() => setActive('operasional')}>Buka semua fitur operasional <ArrowRight size={15} /></button><span><CircleAlert size={14} /> Formulir, pencatatan, dan laporan kini tersedia di tab Operasional.</span></div>
              </> : currentTab ? <Card className="data-card">
                <div className="table-title"><div><span className="section-kicker">DATA LIVE</span><h2>{currentTab === 'master' ? 'Daftar ternak' : currentTab === 'penjualan' ? 'Riwayat penjualan' : 'Data CLR'}</h2></div><span className="table-chip">{currentTable ? `${formatNumber(currentTable.rows.length)} catatan` : 'Memuat'}</span></div>
                {currentState === 'loading' && <div className="loading-state"><motion.span animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}><RefreshCw size={18} /></motion.span> Memuat data dari Google Sheets...</div>}
                {currentState === 'error' && <div className="error-state"><CircleAlert size={18} /><div><strong>Data belum dapat dimuat</strong><p>{errors[currentTab]}</p><Button variant="primary" onClick={() => setRefresh(value => value + 1)}>Coba lagi</Button></div></div>}
                {currentState === 'ready' && currentTable && <DashboardTable key={currentTab} tab={currentTab} table={currentTable} query={query} />}
              </Card> : null}
            </motion.section>
          </AnimatePresence>
          <footer className="gd-footer"><span>CV.SWS · Depo Subang</span><span>Data diambil dari Google Sheets</span></footer>
        </main>
      </div>
      <nav className="mobile-dock" aria-label="Navigasi dashboard">
        {tabs.map(({ id, short, icon: Icon }) => <button className={active === id ? 'is-active' : ''} key={id} onClick={() => { setActive(id); setQuery('') }} aria-current={active === id ? 'page' : undefined}>
          <Icon size={18} /><span>{short}</span>{active === id && <motion.i layoutId="mobile-nav" />}
        </button>)}
      </nav>
    </div>
  </div>
}
