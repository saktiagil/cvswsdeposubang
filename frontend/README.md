# Monitoring Sapi frontend

React, TypeScript, Tailwind CSS, shadcn-compatible UI structure, and Framer Motion frontend for the Apps Script dashboard.

## Commands

- `npm install` — install project dependencies.
- `npm run dev` — local Vite preview. Live Sheets data is available only in the Apps Script HTML service.
- `npm run build` — type-check and create the root `DashboardReact.html` bundle used by Apps Script, including the complete legacy operational page inside the React Operasional view.
- `npm run lint` — lint the frontend source.

UI components live in `src/components/ui`. The React dashboard's Operasional view embeds the existing Apps Script dashboard to preserve its complete forms and workflows; `?legacy=1` remains available as a standalone fallback.
