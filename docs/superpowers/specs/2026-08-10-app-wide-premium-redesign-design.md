# GRC System — App-Wide Premium Redesign Design

**Date:** 2026-08-10
**Status:** Design approved by user in conversation; proceeding straight to implementation.

## Purpose

The Policies module (`PolicyList`, `PolicyDetail`, `PolicyForm` — see `2026-08-10-policies-premium-redesign-design.md`) already has the premium visual treatment: elevated `Card`/`Paper` wrappers, soft pastel status chips, and colored type-icon swatches. This phase extends the exact same visual language to every remaining page: Findings (List/Detail/Form), Users, Departments, Branches, and Roles & Permissions — so the whole app is visually consistent, not just Policies.

## Current State (as of design time)

- `FindingList.tsx`/`UserList.tsx`/`DepartmentList.tsx`/`BranchList.tsx` already have search/filter/sort/pagination (from `2026-08-10-datatable-pagination-sort-filter`), but plain `Box` filter bars and bare `TableContainer`/`Table` — no elevation, no soft chips, no icons.
- `FindingDetail.tsx` is a flat sequence of `Typography`/`Chip`/`List`/form-`Card`s directly on the page background — same shape `PolicyDetail.tsx` had before its own redesign.
- `FindingForm.tsx` is a single `Card` with stacked `TextField`s, no section labels — same shape `PolicyForm.tsx` had before its own redesign.
- `RolePermissions.tsx` is a bare `TableContainer`/`Table` (the permission matrix) plus a row of per-role "Save" buttons — no chips or type concept apply here (it's a boolean grid, not a status/type-driven list).
- All chip usages across these files use MUI's default solid-filled `Chip` (`color="success"/"warning"/"info"/"default"`), the same as Policies had before its redesign.

## Decisions

| Question | Decision |
|---|---|
| Scope | All remaining pages: Findings (List/Detail/Form), Users, Departments, Branches, Roles & Permissions. |
| Visual language | Identical to the already-approved Policies redesign — elevated `Card`/`Paper` (soft `boxShadow`, not MUI's numbered elevation), soft pastel `Chip` colors via a local per-file `CHIP_STYLE` map, colored icon swatches where a page has a natural type/category concept. |
| Chip/icon maps | Duplicated per-file (not extracted to a shared module) — same explicit precedent as Policies: bespoke presentational values stay local. |
| Findings Owner Team icons | `AUDIT` → `FactCheckOutlined`, indigo swatch (matches Policy's `POLICY` indigo). `COMPLIANCE` → `GavelOutlined`, teal swatch (matches Policy's `CIRCULAR` teal, otherwise unused here). |
| Findings status/verdict chip colors | `PENDING` amber, `COMPLIED` blue (new tone — Findings' `COMPLIED` state has no Policies equivalent), `VERIFIED_COMPLIANCE` green, `NOT_ACCEPTABLE` (review verdict) red (new tone — Policies never has a rejection-style chip). |
| Users/Departments/Branches chip colors | `ACTIVE` green, `INACTIVE` gray — identical values already used for Policies' `PUBLISHED`/`DRAFT` chips. |
| Users row identity | Adds a small avatar-with-initials swatch per row (reusing the initials-from-full-name logic already in `UserMenu.tsx`, duplicated locally per the "no shared module for bespoke presentational bits" precedent) — a natural fit since Users already has identity data, unlike Departments/Branches which have none. |
| Add/Edit dialogs (Users/Departments/Branches) | **Unchanged.** These are functional forms with no chips or type icons to restyle; only the List page (filter bar + table) gets the premium treatment. |
| Roles & Permissions | Gets the elevated-card/muted-header treatment for its table, but **no chips or icons** — a permission matrix has no status/type concept, so there is nothing there for those to apply to. |
| Business logic | **Untouched everywhere.** No change to any `load()`, create/edit/delete/toggle-status/publish/acknowledge/reply/review handler, dialog, filter/sort/search logic (from the prior datatable phase), or permission check in any of the seven files — purely additive/restyling. |

## Chip Color Reference (new tones beyond what Policies already established)

| State | Background | Text |
|---|---|---|
| Findings `COMPLIED` | `#e8f0fe` | `#1a56db` |
| Review verdict `NOT_ACCEPTABLE` | `#fdecea` | `#c62828` |
| (Reused from Policies) `ACTIVE`/`PUBLISHED`/`VERIFIED_COMPLIANCE`/success-like | `#e8f5ee` | `#1e7d4e` |
| (Reused from Policies) `INACTIVE`/`DRAFT`/`ARCHIVED`/default-like | `#eef0f4` | `#6b7280` |
| (Reused from Policies) `PENDING`/warning-like | `#fff4e0` | `#a15c00` |

## Component Architecture

**`FindingList.tsx`:** filter `Box` → elevated `Paper` (search field gains a search icon via `InputAdornment`, matching `PolicyList`); table `TableContainer` → wrapped in an elevated `Card`; header cells get the muted-uppercase `sx`; Code cell gains the Owner Team icon swatch (reusing the swatch pattern, but keyed by `ownerTeam` rather than a `type` field); status `Chip` restyled via the new `CHIP_STYLE` map. Existing sort/search/filter/pagination wiring (from the datatable phase) is untouched — only JSX/styling around it changes.

**`FindingDetail.tsx`:** same restructuring `PolicyDetail.tsx` went through — status/owner-team chips + description/recommendation/deadline become one elevated card (with the Owner Team icon swatch); the responses `List` becomes its own elevated "Timeline" card with soft compliance-status chips and nested soft review-verdict chips; the conditional "Submit Reply" and "Review Reply" form cards get the same elevation/shadow as every other card on the page (they're already `Card`s, just gain the shared `cardSx`). Every `canEdit`/`canReply`/`canReview` conditional and every handler stays byte-for-byte identical.

**`FindingForm.tsx`:** same treatment as `PolicyForm.tsx` — existing single `Card` gains the shared shadow/radius, plus two new small uppercase section labels ("Finding Details" above description/recommendation/deadline/policy-tag, "Assignment" above owner-team/officer). Existing branch/personnel/policy/officer-lookup `useEffect`s and `handleSubmit` are untouched.

**`UserList.tsx`/`DepartmentList.tsx`/`BranchList.tsx`:** identical restructuring — filter `Box` → elevated `Paper`, table → wrapped in an elevated `Card`, header cells get the muted-uppercase `sx`, status `Chip`s restyled via each file's own `CHIP_STYLE` map. `UserList.tsx` additionally gets a per-row avatar-with-initials swatch next to the name. Every filter/sort/search/pagination hook wiring, dialog, and handler from the prior datatable phase stays untouched.

**`RolePermissions.tsx`:** the `TableContainer`/`Table` wraps in an elevated `Card`; the "Permission" and per-role name header cells get the muted-uppercase `sx`; the row of "Save {role}" buttons gets consistent spacing/padding matching the visual weight of the rest of the app. `toggle`/`save`/`load` logic is untouched.

## Testing

Same convention as every prior UI phase: `npx tsc --noEmit`, `npx eslint .`, `npm run build` from `frontend/`, plus a manual browser check per file — log in as `admin@grc.local`/`Admin@12345`, confirm each restyled page renders correctly (elevated cards, soft chips, icons where applicable), all existing filters/search/sort/pagination (Findings/Users/Departments/Branches) still work exactly as before, all existing role-gated actions (Findings' Edit/Reply/Review, Users/Departments/Branches' Add/Edit/Activate/Deactivate, Roles' per-role Save) still function, no console errors, no page-level horizontal overflow.

## Out of Scope

- Any change to `theme.ts`, global component overrides, or Policies' already-shipped chip/icon styling.
- Any change to Add/Edit dialog internals (Users/Departments/Branches) — functional forms with nothing to restyle.
- Any change to filter/sort/search/pagination *logic* — only the surrounding visual chrome changes; the `useDataTable` wiring from the prior phase is reused as-is.
- Any new business feature, field, filter, or validation rule.
- Any backend/API change.
- Extracting chip-color/icon/avatar-initials maps into shared modules — kept as local per-file constants, matching the Policies precedent.
