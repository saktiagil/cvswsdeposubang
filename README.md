# Monitoring Sapi CV.SWS

The Apps Script web app serves a React dashboard with four views: an overview, Master Data, Penjualan, and CLR. The **Operasional** view embeds the complete existing operational dashboard so its established forms, feeding records, PEN movement, reports, exports, delivery notes, and audit tools remain available in the new app.

- The legacy dashboard is also available directly at the same web-app URL with `?legacy=1`.
- `pwa/` is the public Firebase Hosting launcher.

## Frontend

The React/TypeScript source is in `frontend/src`. UI primitives and the glassy dashboard component are under `frontend/src/components/ui`, with the shadcn-compatible configuration in `frontend/components.json`. Styling uses Tailwind CSS and `src/index.css`; tab transitions and row entrances use Framer Motion.

Build the single-file Apps Script HTML bundle:

```powershell
cd frontend
npm install
npm run build
```

The build type-checks and bundles the app and legacy operational page into the root `DashboardReact.html`, inlining JavaScript, CSS, and fonts so the Apps Script HTML service can serve them. Do not edit that generated bundle directly. The dashboard reads live sheets through the existing `google.script.run` APIs; local Vite preview has no Apps Script bridge and therefore cannot load live spreadsheet data.

After review, sync and deploy the Apps Script project from the workspace root with `clasp push` and an update to the existing Web App deployment. Changes are not published by `npm run build`.

## Access note

The current Web App is configured for anonymous access and executes as its deploying owner. Anyone with its URL can read data and use the existing write-capable legacy dashboard. Do not treat the URL as an access-control boundary.
