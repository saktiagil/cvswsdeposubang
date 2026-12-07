/** Parse meta apps-script-url shell React (GlassyDashboard).
 *  Validasi ketat: harus http(s) dan bukan scriptlet mentah (<?= ... ?>) —
 *  scriptlet yang tidak diproses membuat new URL melempar SyntaxError
 *  dan mematikan seluruh shell. */
export function buildLegacyDashboardUrl(
  configuredUrl: string | null | undefined,
  base: string,
): { url: string; origin: string } {
  const configured = (configuredUrl ?? '').trim()
  if (!configured) return { url: '', origin: '' }
  try {
    const url = new URL(configured, base)
    // '<' ter-encode %3C di href — periksa input mentah juga.
    if (!/^https?:$/.test(url.protocol) || url.href.includes('<') || configured.includes('<')) {
      return { url: '', origin: '' }
    }
    url.searchParams.set('legacy', '1')
    url.searchParams.set('embed', '1')
    return { url: url.toString(), origin: url.origin }
  } catch {
    return { url: '', origin: '' }
  }
}
