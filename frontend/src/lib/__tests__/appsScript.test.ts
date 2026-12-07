import { describe, expect, it } from 'vitest'
import { buildLegacyDashboardUrl } from '../appsScript'

const BASE = 'https://shell.example.com/'

describe('buildLegacyDashboardUrl', () => {
  it('valid: URL Apps Script dipakai + param legacy=1&embed=1', () => {
    const { url, origin } = buildLegacyDashboardUrl(
      'https://script.google.com/macros/s/AKfy/exec',
      BASE,
    )
    expect(url).toBe('https://script.google.com/macros/s/AKfy/exec?legacy=1&embed=1')
    expect(origin).toBe('https://script.google.com')
  })

  it('relative URL di-resolve terhadap base shell', () => {
    const { url, origin } = buildLegacyDashboardUrl('/exec', 'https://script.google.com/macros/s/xyz/')
    expect(url.startsWith('https://script.google.com/exec?')).toBe(true)
    expect(origin).toBe('https://script.google.com')
  })

  it('kosong/null → shell tampil error state, tidak crash', () => {
    expect(buildLegacyDashboardUrl('', BASE)).toEqual({ url: '', origin: '' })
    expect(buildLegacyDashboardUrl(null, BASE)).toEqual({ url: '', origin: '' })
    expect(buildLegacyDashboardUrl(undefined, BASE)).toEqual({ url: '', origin: '' })
  })

  it('scriptlet mentah <?= APP_SCRIPT_URL ?> ditolak (tidak boleh jadi URL)', () => {
    expect(buildLegacyDashboardUrl('<?= APP_SCRIPT_URL ?>', BASE)).toEqual({ url: '', origin: '' })
  })

  it('protokol non-http ditolak', () => {
    expect(buildLegacyDashboardUrl('javascript:alert(1)', BASE)).toEqual({ url: '', origin: '' })
    expect(buildLegacyDashboardUrl('file:///etc/passwd', BASE)).toEqual({ url: '', origin: '' })
    expect(buildLegacyDashboardUrl('data:text/html,x', BASE)).toEqual({ url: '', origin: '' })
  })

  it('URL rusak tidak melempar exception', () => {
    expect(() => buildLegacyDashboardUrl('http://[::1:bad', BASE)).not.toThrow()
    expect(buildLegacyDashboardUrl('http://[::1:bad', BASE)).toEqual({ url: '', origin: '' })
  })
})
