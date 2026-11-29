export type TabKey = 'master' | 'penjualan' | 'clr'

export interface SheetTable {
  headers: string[]
  rows: string[][]
  sheetName: string
}

const headerCandidates: Record<TabKey, string[][]> = {
  master: [['EARTAG', 'NOTEL'], ['EARTAG', 'PEN'], ['NOTEL', 'PEN']],
  penjualan: [['TANGGAL PANEN', 'EARTAG'], ['NO', 'TANGGAL PANEN', 'EARTAG'], ['SHIPMENT', 'EARTAG'], ['TANGGAL PANEN', 'TUJUAN']],
  clr: [['SHIPMENT', 'EARTAG'], ['CLR', 'EARTAG'], ['SHIPMENT', 'KETERANGAN']],
}

function findHeaderIndex(data: string[][], tab: TabKey): number {
  for (const candidate of headerCandidates[tab]) {
    const index = data.slice(0, 40).findIndex(row => {
      const text = row.join(' ').toUpperCase()
      return candidate.every(keyword => text.includes(keyword))
    })
    if (index >= 0) return index
  }
  return tab === 'penjualan' ? 7 : tab === 'clr' ? 5 : 0
}

export function parseSheetResponse(response: SheetResponse, tab: TabKey): SheetTable {
  if (!response.success || !response.data?.length) {
    throw new Error(response.message || 'Data tidak tersedia.')
  }
  const index = findHeaderIndex(response.data, tab)
  const headers = response.data[index] || []
  const rows = response.data.slice(index + 1).filter(row => row.some(value => value.trim() !== ''))
  return { headers, rows, sheetName: response.sheetUsed || '' }
}

export function loadSheet(tab: TabKey): Promise<SheetTable> {
  const runner = window.google?.script?.run
  if (!runner) {
    return Promise.reject(new Error('Buka dashboard melalui Google Apps Script untuk memuat data langsung.'))
  }
  return new Promise((resolve, reject) => {
    runner
      .withSuccessHandler(response => {
        try {
          resolve(parseSheetResponse(response, tab))
        } catch (error) {
          reject(error)
        }
      })
      .withFailureHandler(reject)
      .getSheetData(tab, false)
  })
}

export function valueFor(headers: string[], row: string[], ...names: string[]): string {
  const normalizedHeaders = headers.map(normalizeHeader)
  for (const name of names) {
    const index = normalizedHeaders.indexOf(normalizeHeader(name))
    if (index >= 0) return row[index] || ''
  }
  return ''
}

export function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function numberValue(value: string): number | undefined {
  const normalized = value.trim().replace(/\s/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.')
  if (!normalized) return undefined
  const result = Number(normalized)
  return Number.isFinite(result) ? result : undefined
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(value)
}
