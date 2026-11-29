# Firebase authenticated API (local scaffold)

This folder is a local-only Firebase Functions v2 proxy. It verifies a revoked-aware Firebase ID token, requires a verified email explicitly listed in `ALLOWED_EMAILS`, restricts requests to read-only actions, then forwards through a server-side bridge secret. The secret is never shipped to the browser.

Before a later deployment, configure the Firebase project and Functions secrets `GAS_WEBAPP_URL` (the existing Apps Script `/exec` URL) and `GAS_BRIDGE_SECRET`. Set the Apps Script project Script Property `FIREBASE_BRIDGE_SECRET` to the same high-entropy value. Provide `ALLOWED_EMAILS` as a comma-separated runtime environment variable. Do not leave the allowlist empty. Enable Firebase Authentication email/password (or another verified provider) and restrict account creation appropriately.

The existing Apps Script web app still has `access: ANYONE`; direct unauthenticated `doGet` remains exposed until a deliberate migration/deployment change. The new `doPost` checks the bridge secret, but it does not authenticate browser users itself. Keep write methods disabled until the PWA client and server-side authorization/audit policy are migrated and tested. This scaffold has not been deployed or validated against live Firebase/Sheets.
