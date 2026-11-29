import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export default defineConfig({
  resolve: {
    alias: { '@': resolve(fileURLToPath(new URL('.', import.meta.url)), 'src') },
  },
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/main.tsx', import.meta.url)),
      formats: ['iife'],
      name: 'MonitoringSapiDashboard',
      fileName: () => 'dashboard.js',
    },
    cssCodeSplit: false,
  },
})
