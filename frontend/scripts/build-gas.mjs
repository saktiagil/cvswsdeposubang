import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const projectRoot = resolve(import.meta.dirname, '..')
const workspaceRoot = resolve(projectRoot, '..')
const bundledJs = await readFile(resolve(projectRoot, 'dist/dashboard.js'), 'utf8')
const inlineScriptPattern = '`<script><\\/script>`'
const inlineScriptOccurrences = bundledJs.split(inlineScriptPattern).length - 1
if (inlineScriptOccurrences !== 2) {
  throw new Error(`Expected two React inline-script probes; found ${inlineScriptOccurrences}.`)
}
const js = bundledJs.replaceAll(inlineScriptPattern, "'<scr'+'ipt></scr'+'ipt>'")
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
  <title>Dashboard Peternakan - CV.SWS</title>
  <style>${css}</style>
</head>
<body>
  <div id="root"></div>
  <script>${js}</script>
</body>
</html>`

await writeFile(resolve(workspaceRoot, 'DashboardReact.html'), html, 'utf8')
console.log(`Generated ${resolve(workspaceRoot, 'DashboardReact.html')}`)
