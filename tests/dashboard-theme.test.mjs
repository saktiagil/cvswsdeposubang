import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const dashboard = await readFile(new URL('../Index.html', import.meta.url), 'utf8')
const tailwindConfig = await readFile(new URL('../frontend/tailwind.legacy.config.js', import.meta.url), 'utf8')

test('legacy dashboard only supports the light appearance', () => {
  assert.doesNotMatch(dashboard, /id="darkModeToggle"|toggleDarkMode|initializeDarkMode|cvsws-dark-mode/)
  assert.doesNotMatch(dashboard, /prefers-color-scheme:\s*dark|\.dark(?:\s|:|\{)|dark:/)
  assert.doesNotMatch(tailwindConfig, /darkMode\s*:/)
})