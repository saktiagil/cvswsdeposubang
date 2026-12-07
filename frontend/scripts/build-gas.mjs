import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const projectRoot = resolve(import.meta.dirname, '..')
const workspaceRoot = resolve(projectRoot, '..')
const js = await readFile(resolve(projectRoot, 'dist/dashboard.js'), 'utf8')
const jsBase64 = Buffer.from(js, 'utf8').toString('base64')
const motionJs = await readFile(resolve(projectRoot, 'dist/dashboard-motion.js'), 'utf8')
const motionBase64 = Buffer.from(motionJs, 'utf8').toString('base64')
const motionHtml = `<script type="text/plain" id="dashboard-motion-bundle">${motionBase64}</script>
<script>
  (function() {
    const encoded = atob(document.getElementById('dashboard-motion-bundle').textContent)
    const bytes = Uint8Array.from(encoded, character => character.charCodeAt(0))
    const motion = document.createElement('script')
    motion.textContent = new TextDecoder('utf-8').decode(bytes)
    document.body.append(motion)
  })()
</script>`
await writeFile(resolve(workspaceRoot, 'LegacyMotion.html'), motionHtml, 'utf8')
const cssFile = (await readdir(resolve(projectRoot, 'dist'))).find(file => file.endsWith('.css'))
if (!cssFile) throw new Error('Vite did not emit a CSS bundle.')
const css = await readFile(resolve(projectRoot, 'dist', cssFile), 'utf8')

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#17392c">
  <meta name="description" content="Dashboard monitoring ternak CV.SWS Depo Subang.">
  <meta name="apps-script-url" content="<?= APP_SCRIPT_URL ?>">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' rx='10' fill='%231c4a37'/%3E%3Ctext x='24' y='33' font-family='Arial' font-size='22' font-weight='bold' text-anchor='middle' fill='%23f1eee5'%3ES%3C/text%3E%3C/svg%3E">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@300..800&display=swap" rel="stylesheet">
  <title>Dashboard Peternakan - CV.SWS</title>
  <style>${css}</style>
</head>
<body>
  <div id="root"></div>
  <script type="text/plain" id="dashboard-bundle">${jsBase64}</script>
  <script>
    const encoded = atob(document.getElementById('dashboard-bundle').textContent)
    const bytes = Uint8Array.from(encoded, character => character.charCodeAt(0))
    const app = document.createElement('script')
    app.textContent = new TextDecoder('utf-8').decode(bytes)
    document.body.append(app)
  </script>
</body>
</html>`

await writeFile(resolve(workspaceRoot, 'DashboardReact.html'), html, 'utf8')
console.log(`Generated ${resolve(workspaceRoot, 'DashboardReact.html')}`)
