import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    emptyOutDir: false,
    lib: {
      entry: fileURLToPath(new URL('./src/legacy-motion.ts', import.meta.url)),
      formats: ['iife'],
      name: 'MonitoringSapiMotion',
      fileName: () => 'dashboard-motion.js',
    },
  },
})
