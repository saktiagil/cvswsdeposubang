# Beranda Executive Dashboard - Design Specification

**Status:** Draft for approval

**Goal:** Replace the legacy Beranda entry with one role-aware operational summary that combines Master, Penjualan, and CLR data without exposing raw tables as the primary experience.

## Platform Adaptation

The existing application is a Google Apps Script HTML web app embedded inside a React shell, with data returned by `getSheetData` and specialized CLR functions. The implementation should preserve this architecture instead of introducing Next.js or a second backend.

## Scope

- One active location.
- All active pens.
- Role switcher: Pemilik, Petugas Kandang, Admin Penjualan.
- Beranda is an executive summary, while Master, Penjualan, and CLR remain the detail workspaces.

## Page Structure

### Header

- Location filter: default `Semua Pen - Lokasi Utama`.
- Pen filter: optional single-Pen scope.
- Quick actions:
  - `Catat Pakan Hari Ini` opens the CLR data-entry workflow.
  - `Catat Penjualan` switches to Penjualan and focuses the sales-entry form.
  - `Tambah Shipment` switches to Master and opens or scrolls to the shipment/master-entry workflow.
- Quick actions may open existing forms first; no new duplicate form engine is created.

### Role Priority

**Pemilik**

- Show all five KPI cards.
- Show ADG chart and sales-versus-target analysis.
- Show low-feed, low-ADG, and anomaly warnings.

**Petugas Kandang**

- Prioritize feed consumed today, feed remaining days, and the below-standard Pen table.
- Lead with `Catat Pakan Hari Ini`.

**Admin Penjualan**

- Prioritize ready-to-sell population, monthly sales versus target, recent transactions, and `Catat Penjualan`.

Role selection is a display preference persisted in browser storage. Every role sees the same underlying data and safety alerts.

## KPI Definitions

### 1. Populasi Sapi Hidup

Display active Master Data population. For a robust V1 calculation:

- Count unique valid ear tags in the active population status, excluding records explicitly marked SOLD or otherwise cancelled.
- Cross-check sold totals against Penjualan when a transaction identifier can be matched.
- Return `0` for missing or invalid data, never `NaN`.

### 2. Sapi Siap Jual

Count active records that satisfy the existing ready/sold business rule in Master Data. V1 should use the existing `READY` status until an explicit ready-panen age/weight formula is documented.

### 3. ADG Rata-Rata

Use the existing ADG metric already written to Master/Penjualan and calculate a weighted average by valid animal records. If no valid ADG exists, display `-`.

Status:

- Green when ADG is at or above the configured standard.
- Red below standard.

The standard starts as a named constant controlled in source and must not be silently recalculated when the number of records changes.

### 4. Konsumsi Pakan Hari Ini

Use the latest CLR feeding date available. Calculate total recorded feed in kilograms divided by active animal population. If the latest intake is more than 10% below the rolling 3-day average, show an amber or red warning.

### 5. Sisa Stok Pakan

Calculate remaining stock divided by average daily feed consumption. Return `-` when consumption is zero or stock is missing; never divide by zero.

- Red if 7 days or fewer remain.
- Amber if 8-14 days remain.
- Green above 14 days.

## Data And Anomaly Rules

- Master, Penjualan, and CLR values are cached in the existing `cacheData` structure.
- Aggregation runs in small browser helpers first; server-side Google Apps Script helpers are added only when aggregation requires joining sheets or cannot be derived reliably in the existing payload.
- Sale quantity for a shipment must not exceed its Master population.
- Intake entries with no valid active Pen population are flagged.
- Missing headers or unparseable numbers do not crash the page.
- Anomaly banner appears as a compact warning list, not a blocking modal.

## Page Widgets

### Grid Row 1

Five responsive KPI cards, 5 columns on desktop and 2 columns plus full-width final card on mobile.

### Grid Row 2

- ADG chart per shipment/Pen.
- Monthly Penjualan progress against a configurable target.
- Below-standard Pen action table.
- Five recent sales transactions.

### Mobile

- Role switcher as a segmented control.
- Filters in a compact drawer or horizontally wrapping controls.
- KPI cards in a stable 2-column grid.
- Tables become scrollable cards or retain a horizontal scroll region with sticky headers.
- Fixed bottom navigation has clearance from page content and 44px touch targets.

## Existing Technical Integration

- `cacheData.master`, `cacheData.penjualan`, `cacheData.clr` remain the current data sources.
- `getTableData` remains responsible for header matching.
- `updateDashboardSummary` becomes the owner of executive aggregates and anomaly state.
- `switchTab` remains the bridge for role quick actions and legacy tab navigation.
- Any data element rendered conditionally must use null guards.
- Beranda must not call a nonexistent `container-landing`; it uses only existing Master/Penjualan/CLR containers or receives a real dedicated container with a matching load handler.

## Acceptance Criteria

- Beranda loads even if one of the three sheets fails; failures are isolated with labeled fallback states.
- All five KPIs show `-` rather than `NaN`, `undefined`, or `null` for unavailable calculations.
- Role switching changes priority order and remains keyboard accessible.
- Location/Pen filters update every KPI and chart on the page.
- Quick actions navigate to real existing forms.
- Anomalies are visible and traceable to shipment/Pen identifiers.
- The page passes 375px, 768px, 1024px, and 1440px viewport checks.
- Reduced-motion settings disable non-essential transitions.

## Implementation Phases

1. Restore and isolate Beranda load state.
2. Add role switcher and filter state.
3. Build KPI data helpers and unit checks.
4. Render KPI cards and anomaly banner.
5. Add ADG, sales progress, Pen action table, and recent sales.
6. Add quick actions and mobile behavior.
7. Verify live data, build, deploy, and run browser interaction checks.

## V1 Decisions

- Remaining feed stock: use an auto-detected feed-stock column with aliases such as `Sisa Stok`, `Stok Pakan`, `Saldo Stok`, `Saldo Karung`, and `Stok Tersisa`. If no alias is found, display `-` and create an anomaly warning instead of estimating a value.
- Standard ADG target: `0.8 kg/ekor/hari`.
- Ready-to-sell: use the existing Master `STATUS = READY` rule only in V1.
- Monthly sales target unit: ekor.
- Monthly sales target source: create a dedicated configuration sheet. V1 uses one global monthly target in the sheet, with optional future Pen-level overrides.
- Pen filter: use all existing Pen population IDs found in Master/CLR, defaulting to all active locations.
