# Monitoring Sapi frontend

React/TypeScript UI prototype using Tailwind CSS, shadcn-compatible UI structure, and Framer Motion. The Apps Script web app serves its operational dashboard directly from the root `Index.html` and includes the production Framer Motion bundle generated from `src/legacy-motion.ts`.

## Commands

- `npm install` — install project dependencies.
- `npm run dev` — local Vite preview. Live Sheets data is available only in the Apps Script HTML service.
- `npm run build` — type-check and build the React prototype plus the root `LegacyMotion.html` bundle used by Apps Script.
- `npm run lint` — lint the frontend source.

UI components live in `src/components/ui`. The deployed three-tab operational workflows remain in `../Index.html`; `scripts/build-gas.mjs` also generates the Framer Motion HTML include for that page.
