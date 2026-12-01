# Dashboard UX Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the CV.SWS dashboard's hierarchy, iframe states, motion, keyboard behavior, and mobile navigation without changing its operational structure.

**Architecture:** Keep the existing React/Vite shell and legacy iframe intact. Add a small set of explicit UI states and Framer Motion transitions inside `glassy-dashboard.tsx`, then align the existing sage-green stylesheet with accessible sizing and responsive rules.

**Tech Stack:** React 19, TypeScript, Vite, Framer Motion, Lucide React, CSS.

**Spec:** The user's Dashboard Lengkap selection in the current conversation.

## Global Constraints

- Preserve the sage-green visual identity and existing tab structure: Master Data, Penjualan, CLR.
- Keep the Google Sheets legacy iframe and all postMessage contracts operational.
- Keep the existing Framer Motion dependency; do not add an animation dependency.
- Support 375px, 768px, 1024px, and 1440px viewports.
- Maintain visible keyboard focus, 44px minimum touch targets on mobile, and reduced-motion behavior.

## Review Focus

- Missing iframe metadata or blocked postMessage: render a clear unavailable state and preserve retry behavior.
- Mobile dock obscuring focused controls or the viewport bottom: reserve safe-area and dock clearance.
- Rapid tab switching: cancel stale loading presentation and keep heading/navigation state synchronized.
- Refresh while iframe is loading or ready: communicate action feedback without falsely claiming success.
- Reduced-motion users: keep the final UI state immediate and disable decorative transitions.

---

### Task 1: Define refreshable iframe states

**Files:**
- Modify: `frontend/src/components/ui/glassy-dashboard.tsx`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: existing `cvsws-dashboard-ready`, `cvsws-dashboard-height`, and `cvsws-dashboard-refresh` messages.
- Produces: accessible loading, ready, refreshing, error, and unavailable states in the React shell.

- [ ] **Step 1:** Replace the binary loading/ready/error presentation with explicit copy and visible progress feedback.
- [ ] **Step 2:** Disable the refresh action while a refresh acknowledgement is pending, and restore it after the ready message or timeout.
- [ ] **Step 3:** Add an error panel with a retry action when the iframe URL is missing or the existing 30-second load timeout expires.
- [ ] **Step 4:** Run `npm run build` and confirm TypeScript and Vite compilation succeed.

### Task 2: Improve hierarchy and motion

**Files:**
- Modify: `frontend/src/components/ui/glassy-dashboard.tsx`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: `active`, `currentTab`, `frameState`, and `reduceMotion`.
- Produces: stable tab heading transitions and consistent button feedback.

- [ ] **Step 1:** Give the active tab heading a concise, stable entrance and keep it mounted for equivalent screen-reader and visual text.
- [ ] **Step 2:** Apply one consistent press/hover transition to navigation and action buttons.
- [ ] **Step 3:** Keep active navigation indicators spatially continuous on desktop and mobile.
- [ ] **Step 4:** Respect `useReducedMotion` and the CSS reduced-motion media query.
- [ ] **Step 5:** Run `npm run build` and inspect the desktop and mobile layout for no overlap or text truncation.

### Task 3: Improve accessibility and mobile layout

**Files:**
- Modify: `frontend/src/components/ui/glassy-dashboard.tsx`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: existing tab and refresh controls.
- Produces: accessible control names, tab state, live status announcements, and mobile-safe spacing.

- [ ] **Step 1:** Add `aria-live="polite"` status copy, explicit refresh status text, and no-icon-only control ambiguity.
- [ ] **Step 2:** Ensure all controls keep a visible 3px focus ring and keyboard activation behavior.
- [ ] **Step 3:** Make mobile navigation controls at least 44px tall and add bottom clearance for the fixed dock.
- [ ] **Step 4:** Prevent horizontal overflow and keep status text, heading, and iframe container readable at 375px.
- [ ] **Step 5:** Run `npm run build`, then verify 375px, 768px, 1024px, and 1440px viewports with the running app.

### Task 4: Final verification and review

**Files:**
- Review: `frontend/src/components/ui/glassy-dashboard.tsx`
- Review: `frontend/src/index.css`

- [ ] **Step 1:** Run `npm run build` from `frontend/` and confirm exit code 0.
- [ ] **Step 2:** Run `npm run lint` from `frontend/` and report all remaining findings.
- [ ] **Step 3:** Use Playwright screenshots at 375px, 768px, 1024px, and 1440px and inspect the rendered UI.
- [ ] **Step 4:** Dispatch a fresh code-review pass against the implementation diff and fix Critical or Important findings.
