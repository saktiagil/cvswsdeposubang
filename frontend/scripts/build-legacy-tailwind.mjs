/** Bangun Tailwind CSS untuk dashboard lama (Index.html) dan tanam hasilnya
 *  langsung ke Index.html menggantikan CDN cdn.tailwindcss.com + config inline.
 *  Jalankan: npm run build:legacy-tailwind (dari folder frontend). */
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const projectRoot = resolve(import.meta.dirname, '..')
const workspaceRoot = resolve(projectRoot, '..')
const outFile = resolve(projectRoot, 'dist', 'legacy-tailwind.css')

// 1) Bangun CSS via Tailwind CLI (config khusus legacy).
// Panggil CLI lewat node langsung — spawn npx.cmd diblokir EINVAL di Node baru.
execFileSync(
  process.execPath,
  [
    resolve(projectRoot, 'node_modules', 'tailwindcss', 'lib', 'cli.js'),
    '-c', resolve(projectRoot, 'tailwind.legacy.config.js'),
    '-i', resolve(projectRoot, 'scripts', 'legacy-tailwind-input.css'),
    '-o', outFile,
    '--minify'
  ],
  { stdio: 'inherit', cwd: projectRoot }
)
const css = await readFile(outFile, 'utf8')

// 2) Ganti blok CDN di Index.html dengan <style> hasil build.
const indexPath = resolve(workspaceRoot, 'Index.html')
let html = await readFile(indexPath, 'utf8')
const cdnScript = '  <script src="https://cdn.tailwindcss.com"></script>\n'
const inlineMode = !html.includes(cdnScript)
if (inlineMode) {
  await rewriteInline(html, indexPath, css)
  process.exit(0)
}

/** Perbarui blok <style id="legacy-tailwind-inline"> yang sudah tertanam. */
async function rewriteInline(html, indexPath, css) {
  if (html.includes('legacy-tailwind-inline')) {
    // Sudah tertanam dari build sebelumnya — perbarui isi <style>-nya.
    const start = html.indexOf('<style id="legacy-tailwind-inline">')
    const end = html.indexOf('</style>', start)
    if (start === -1 || end === -1) throw new Error('Blok legacy-tailwind-inline tidak ditemukan utuh.')
    html = html.slice(0, start) + `<style id="legacy-tailwind-inline">${css}</style>` + html.slice(end)
    await writeFile(indexPath, html, 'utf8')
    console.log('Perbarui Tailwind ter-bundle di Index.html:', css.length, 'karakter')
    return
  }
  throw new Error('CDN Tailwind tidak ditemukan di Index.html.')
}
// Setelah <script src=cdn> dihapus, blok tailwind.config inline juga dihapus
// (config sudah dipindai saat build — nilai tema dikompilasi ke CSS).
const configBlock = html.match(/ {2}<script>\r?\n {4}tailwind\.config = \{[\s\S]*?\r?\n {2}<\/script>\r?\n/)
if (!configBlock) throw new Error('Blok tailwind.config tidak ditemukan di Index.html.')
const replacement = `<style id="legacy-tailwind-inline">${css}</style>\n`
html = html.replace(cdnScript, '')
html = html.replace(configBlock[0], replacement)
await writeFile(indexPath, html, 'utf8')
console.log('Tanam Tailwind ter-bundle di Index.html:', css.length, 'karakter')
