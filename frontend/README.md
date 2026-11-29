# Monitoring Sapi frontend

Optional React/TypeScript dashboard prototype using Tailwind CSS, shadcn-compatible UI structure, and Framer Motion. The Apps Script web app currently serves the operational dashboard directly from the root `Index.html`.

## Commands

- `npm install` — install project dependencies.
- `npm run dev` — local Vite preview. Live Sheets data is available only in the Apps Script HTML service.
- `npm run build` — type-check and create the optional root `DashboardReact.html` bundle.
- `npm run lint` — lint the frontend source.

UI components live in `src/components/ui`. The deployed three-tab operational workflows remain in `../Index.html`; the React prototype is not routed by Apps Script `doGet`.
