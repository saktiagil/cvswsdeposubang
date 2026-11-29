# Monitoring Sapi frontend

React, TypeScript, Tailwind CSS, shadcn-compatible UI structure, and Framer Motion frontend for the Apps Script dashboard.

## Commands

- `npm install` — install project dependencies.
- `npm run dev` — local Vite preview. Live Sheets data is available only in the Apps Script HTML service.
- `npm run build` — type-check and create the root `DashboardReact.html` bundle used by Apps Script.
- `npm run lint` — lint the frontend source.

UI components live in `src/components/ui`. The existing Apps Script dashboard remains at `?legacy=1` for operational actions not yet migrated.
