/** Tailwind build untuk dashboard lama (Index.html) — pengganti CDN.
 *  Konten memindai seluruh Index.html (termasuk class yang dipakai di
 *  string template JS). darkMode 'class' dipakai toggle .dark. */
export default {
  darkMode: 'class',
  content: ['../Index.html'],
  theme: {
    extend: {
      colors: {
        appleBg: '#f1eee5',
        appleCard: '#fffdf7',
        appleDarkBg: '#0e2a20',
        appleBlue: '#1c4a37',
        appleBlueHover: '#245a42',
        appleText: '#131f19',
        appleSubtext: '#75837a',
        appleBorder: '#e2dfd1'
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      }
    }
  },
  plugins: []
}
