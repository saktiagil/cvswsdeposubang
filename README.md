# Monitoring Sapi CV.SWS

The Apps Script web app serves the complete operational dashboard from [Index.html](./Index.html), with three primary tabs: **Master Data**, **Penjualan**, and **CLR**. The floating-sidebar, compact card, neutral palette, and responsive patterns are adapted from `Downloads/dashboard-4-v1`, while all established forms, feeding records, PEN movement, reports, exports, delivery notes, and audit tools remain in place. Framer Motion provides restrained page and content transitions with reduced-motion support.

- The existing web-app URL stays the same; it now opens the complete three-tab workspace directly.
- `pwa/` is the public Firebase Hosting launcher.

## Optional React prototype

The React/TypeScript prototype source is in `frontend/src`. UI primitives and dashboard components are under `frontend/src/components/ui`; the production Apps Script page also uses `frontend/src/legacy-motion.ts` to bundle Framer Motion animations into `LegacyMotion.html`.

Build the React prototype and the Apps Script Framer Motion bundle:

```powershell
cd frontend
npm install
npm run build
```

The Apps Script dashboard runs directly in its HTML service context and reads live sheets through the existing `google.script.run` APIs. `npm run build` generates `LegacyMotion.html`, which is included by the Apps Script template. The standalone React prototype is not the Apps Script entry point. Local Vite preview has no Apps Script bridge and therefore cannot load live spreadsheet data.

After review, sync and deploy the Apps Script project from the workspace root with `clasp push` and an update to the existing Web App deployment. Changes are not published by `npm run build`.

## Access note

The current Web App is configured for anonymous access and executes as its deploying owner. Anyone with its URL can read data and use the existing write-capable legacy dashboard. Do not treat the URL as an access-control boundary.
