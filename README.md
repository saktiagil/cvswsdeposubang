# Monitoring Sapi CV.SWS

The project has two dashboard experiences:

- The new React dashboard is served by Apps Script from `DashboardReact.html`.
- The existing full operational dashboard remains available at the same web-app URL with `?legacy=1`. Keep using it for data-entry forms, record actions, and the CLR workflows while those are migrated.
- `pwa/` is the public Firebase Hosting launcher.

## Frontend

The React/TypeScript source is in `frontend/src`. UI primitives and the glassy dashboard component are under `frontend/src/components/ui`, with the shadcn-compatible configuration in `frontend/components.json`. Styling uses Tailwind CSS and `src/index.css`; tab transitions and row entrances use Framer Motion.

Build the single-file Apps Script HTML bundle:

```powershell
cd frontend
npm install
npm run build
```

The build type-checks and bundles the app into the root `DashboardReact.html`, inlining JavaScript, CSS, and fonts so the Apps Script HTML service can serve it. Do not edit that generated bundle directly. The dashboard reads live sheets through the existing `google.script.run.getSheetData` API; local Vite preview has no Apps Script bridge and therefore cannot load live spreadsheet data.

After review, sync and deploy the Apps Script project from the workspace root with `clasp push` and an update to the existing Web App deployment. Changes are not published by `npm run build`.

## Access note

The current Web App is configured for anonymous access and executes as its deploying owner. Anyone with its URL can read data and use the existing write-capable legacy dashboard. Do not treat the URL as an access-control boundary.
