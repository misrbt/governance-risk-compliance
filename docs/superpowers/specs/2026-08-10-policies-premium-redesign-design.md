# GRC System — Policies Module Premium Redesign Design

**Date:** 2026-08-10
**Status:** Design approved by user in conversation (visual mockup reviewed via the brainstorming visual companion); user directed proceeding straight to implementation.

## Purpose

The Policies module (`PolicyList.tsx`, `PolicyDetail.tsx`, `PolicyForm.tsx`) currently renders on MUI's bare defaults — a plain inline filter row, an unstyled `TableContainer`, stacked `Typography`/`List` blocks on the page background — the same "generic MUI scaffolding" the app shell had before its own redesign. This phase applies the same premium visual language established for the navigation bar (`2026-08-10-navigation-bar-redesign`) to the Policies module: elevated cards, refined typography, icon accents, and soft pastel status chips, without touching business logic, routes, or the API layer.

## Current State (as of design time)

- `PolicyList.tsx`: `PageHeader` + an inline `Box` filter row (two `TextField select`s, a search `TextField`, a `Switch`) + a bare `TableContainer`/`Table` with default MUI `Chip`s (`STATUS_COLOR` maps to solid `success`/`default` chip colors).
- `PolicyDetail.tsx`: `PageHeader` with action buttons + a flat sequence of `Typography`/`Box`/`List`/`Table` directly on the page background (status/category/ack chips, description, target audience, attachments list, version-history table, acknowledgement-status table for officers).
- `PolicyForm.tsx`: already wrapped in a `Card` (`maxWidth: 720`), stacked `TextField`s, a `RadioGroup` for target scope, conditional department/branch `Checkbox` lists in fixed-height scroll boxes.
- All three consume `theme.palette.primary`/`secondary` (navy/gold) implicitly via `Button`/focused `TextField` styling already, from the earlier navigation redesign — no palette changes needed here.

## Decisions

| Question | Decision |
|---|---|
| Scope | All three Policies pages: List, Detail, Form — for consistency across the module, not just the list. |
| List page: stat cards | **No.** Stays filters + table, visually elevated — not turned into a stats dashboard. |
| List layout | **Refined data table** (chosen over a "document library card grid" alternative that was also mocked up) — stays dense/scannable, consistent with how Users/Departments/Branches/Findings already present tabular data. |
| Status/category/ack chip style | Soft pastel pill chips (light-tinted background + matching dark text) replace MUI's default solid-filled `Chip` — applied via local `sx` on each `Chip` in the Policies pages only, **not** a global `theme.ts`/component-override change. Other pages' chips (Users' Active/Inactive, Findings' status, etc.) are unaffected — same "keep the global theme minimal, do bespoke styling locally" principle used for the nav redesign's sidebar-specific colors. |
| Type icons | A small colored icon swatch per `PolicyType` (`POLICY`/`MEMORANDUM`/`CIRCULAR`) next to the title in the list, and next to the type/version subtitle in Detail — new, since Policies pages currently have zero icon usage. |
| Filter bar | Becomes an elevated `Paper`/`Card` instead of a bare inline `Box` row — icon-adorned search field (`InputAdornment`), same filter controls (type/status selects, search, "needs my acknowledgement" switch), no new filters added. |
| Detail page structure | Content (status/category chips, description, target audience, attachments, version history, acknowledgement status) moves from flat page-background elements into elevated `Card`s per section, matching the list's card language. |
| Form page structure | Stays a single `Card` (already is one) but gains section labels ("Basic Information" / "Target Audience") for visual hierarchy, and the department/branch checkbox pickers get a refined bordered scroll box. |
| Business logic | **Untouched.** No change to `load()`/`handleSubmit()`/filtering logic/API calls/routes/permissions checks in any of the three files — purely presentational. |

## Chip Color Mapping (Policies pages only)

| State | Background | Text |
|---|---|---|
| Published | `#e8f5ee` | `#1e7d4e` |
| Draft | `#eef0f4` | `#6b7280` |
| Archived | `#eef0f4` | `#6b7280` |
| Category (outlined-style informational tag) | `#f0eeff` | `#4636d6` |
| Acknowledged | `#e8f5ee` | `#1e7d4e` |
| Pending acknowledgement | `#fff4e0` | `#a15c00` |

These are the exact values from the approved mockup. Implemented as a small shared `sx` helper (or inline per-`Chip` `sx`) within each of the three files — not exported to a shared module, since this is presentational and scoped to one page's local styling, consistent with how `AppShell.tsx`'s bespoke navy/gold values aren't shared either.

## Type Icon Mapping

| `PolicyType` | Icon (`@mui/icons-material`, outlined) | Swatch tint |
|---|---|---|
| `POLICY` | `DescriptionOutlined` | indigo (`#eef2ff` bg / `#4f5fd1` icon) |
| `MEMORANDUM` | `StickyNote2Outlined` | amber (`#fef3e2` bg / `#b8720a` icon) |
| `CIRCULAR` | `CampaignOutlined` | teal (`#e6f7f5` bg / `#0f8f7f` icon) |

## Component Architecture

**`PolicyList.tsx`:**
- Filter row wraps in a `Paper`/`Card` (`sx={{ p: 2, mb: 3, borderRadius: 3 }}`, subtle `boxShadow`), search `TextField` gains a `SearchOutlined` `InputAdornment`.
- Table wraps in a `Card` instead of a bare `TableContainer` (or `TableContainer` nested inside a `Card` for the scroll-container behavior established in the MUI migration). `TableHead` cells get uppercase, muted, smaller-weight styling (`sx` on `TableCell`, not a global override). Title cell renders the type-icon swatch + bold title text side by side. Row hover keeps MUI's built-in `hover` prop, no new hover color needed beyond what `TableRow hover` already provides against the card's white background.
- `STATUS_COLOR` (currently `Record<PolicyStatus, ChipColor>` driving MUI's `color` prop) is replaced by a small local map from status/other chip kinds to `{ bgcolor, color }` pairs, applied via `sx` on each `Chip` (chips keep `variant="filled"` default, just with custom colors — `label`/conditional-rendering logic unchanged).

**`PolicyDetail.tsx`:**
- Same chip-color map and type-icon mapping reused (duplicated locally, not extracted to a shared module — each Policies file already duplicates small local maps like `STATUS_COLOR` today, consistent with the codebase's existing convention of per-file constants over premature shared abstractions).
- Description/target-audience/chips section becomes one `Card`; attachments becomes its own `Card` with `List`/`ListItem`s gaining a file-type icon (`AttachFileOutlined` or similar) per row; version-history and acknowledgement-status each become their own `Card`-wrapped refined table, mirroring the list's table styling.
- All existing conditional rendering (`canEdit`/`canPublish`/`canDelete`/`canNewVersion`/`canUpload`/`canAcknowledge`/`isOfficer`) stays exactly as-is — only the JSX wrapper/styling around each block changes, not the conditions themselves.

**`PolicyForm.tsx`:**
- Existing `Card` gains a subtle `boxShadow`/radius refinement to match List/Detail's elevation.
- Two new small `Typography` section labels ("Basic Information" above the title/type/category/description fields, "Target Audience" above the existing radio group — the existing "Target audience" `Typography` label is promoted to this section-header style rather than a plain bold `body2`).
- Department/branch checkbox `Box`es (currently `sx={{ maxHeight: 180, overflowY: 'auto' }}` with no border) gain a bordered container (`border: 1, borderColor: 'divider', borderRadius: 2, p: 1`) for visual containment — same scroll behavior, same `toggleDepartment`/`toggleBranch` handlers, unchanged.

## Testing

Same convention as every prior UI phase: `npx tsc --noEmit`, `npx eslint .`, `npm run build` from `frontend/`, plus a manual browser check per file — log in as `admin@grc.local`/`Admin@12345`, confirm: filter bar and table render with the new elevated/soft-chip styling on `/policies`, filtering/search/switch still work exactly as before, a policy detail page renders its cards with correct chip colors and all role-gated action buttons still appear/function per permission, the New/Edit Policy form renders with section labels and a bordered checkbox picker when "Specific departments/branches" is selected, form submission still creates/updates a policy correctly. No console errors, no page-level horizontal overflow.

## Out of Scope

- Any change to `theme.ts`, global component overrides, or other pages' Chip styling (Users, Departments, Branches, Findings, Roles) — chip color changes are local to the three Policies files only.
- Stat/summary cards on the list page — explicitly declined.
- Any new filter, field, or business rule.
- Any backend/API change.
- Extracting the chip-color map or type-icon map into a shared module — kept as local per-file constants, matching existing convention.
