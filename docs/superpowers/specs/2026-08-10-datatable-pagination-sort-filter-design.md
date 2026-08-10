# GRC System — DataTable Pagination, Sorting, Search & Advanced Filters Design

**Date:** 2026-08-10
**Status:** Design approved by user in conversation; proceeding straight to implementation.

## Purpose

Every list page (`PolicyList`, `FindingList`, `UserList`, `DepartmentList`, `BranchList`) currently fetches its full dataset once and renders every row in a plain `<Table>` with no pagination, no column sorting, and (for Users/Departments/Branches) no search or filters at all. This phase adds full pagination, column sorting, text search, and page-appropriate advanced filters to all five tables, via one shared reusable mechanism rather than five separate implementations.

## Current State (as of design time)

- **Backend:** confirmed via grep across `backend/src/modules/**/*.service.ts` — every list endpoint (`users`, `departments`, `branches`, `findings`, `policies`) calls Prisma `findMany()` with a fixed `orderBy` and no `where`/`skip`/`take` query-param support. No pagination/sort/filter exists server-side today.
- **Dataset sizes (seeded dev DB):** ~21 users, 3 branches, ~7 departments, ~10 findings, ~6–10 policies — small enough that client-side pagination/sort/filter is fully sufficient; server-side would only matter at a much larger scale.
- **`PolicyList.tsx`** (already redesigned this session): has Type/Status/Search/"needs my acknowledgement" filters, no sorting, no pagination.
- **`FindingList.tsx`**: has Status filter + a free-text Branch-name filter, no sorting, no pagination.
- **`UserList.tsx`**: no filters, no search, no sorting, no pagination — renders all rows.
- **`DepartmentList.tsx`**: no filters, no search, no sorting, no pagination.
- **`BranchList.tsx`**: no filters, no search, no sorting, no pagination.

## Decisions

| Question | Decision |
|---|---|
| Scope | All five list pages: Policies, Findings, Users, Departments, Branches. |
| Client vs. server-side | **Client-side.** No backend changes. Each page keeps its existing single fetch-on-mount `GET` call; pagination/sort/search/filter all operate on the already-fetched array in the browser. |
| Shared mechanism | A single reusable `useDataTable` hook (`frontend/src/lib/useDataTable.ts`) handles search/filter/sort/pagination *state and derivation logic* for every page. Each page's `<Table>` JSX, column set, cell rendering (chips, icons, action buttons), and dialogs are **not** genericized — only the surrounding mechanics are shared. This avoids a risky one-size-fits-all `<DataTable columns={...}>` abstraction fighting each page's genuinely different row content (Policies' type-icon swatches, Users' Edit dialog, Findings' status chips, etc.), while still eliminating five duplicate copies of pagination math and sort comparators. |
| Pagination control | MUI's built-in `TablePagination` component (not a custom-built one) — standard rows-per-page selector + prev/next, placed under each table. |
| Sorting | Every real data column (not the trailing action column) is sortable via clicking its header — ascending/descending toggle, one sort column active at a time (matches MUI's own `TableSortLabel` convention, used here). |
| Search | A single free-text search box per page, matching against that page's most relevant string fields (title/category for Policies — already exists; code/branch/personnel for Findings; name/email for Users; name for Departments; name/code/address for Branches). |
| Advanced filters (per page, matched to that page's actual data model — see table below) | Policies: unchanged, already sufficient (Type/Status/needs-ack). Findings: adds Owner Team. Users: adds Department/Branch/Role/Status (currently has none). Departments: adds Status (currently has none). Branches: adds Status (currently has none). |
| Business logic | **Untouched.** No change to any `load()`, create/edit/delete/toggle-status handler, dialog, or permission check in any of the five files — purely additive (new state, new UI, wraps existing data through the shared hook). |

## Per-Page Filter/Sort/Search Matrix

| Page | Search fields | Filters | Sortable columns |
|---|---|---|---|
| Policies | title, category (existing) | Type, Status, Needs my acknowledgement (existing, unchanged) | Title, Type, Version, Status, Category, Published |
| Findings | code, branch name, personnel name (branch search existing; code/personnel new) | Status (existing), Owner Team (new) | Code, Branch, Personnel, Owner Team, Status, Deadline |
| Users | full name, email (new) | Department, Branch, Role, Status (all new) | Name, Email, Position, Department, Branch, Role, Status |
| Departments | name (new) | Status (new) | Name, Status |
| Branches | name, code, address (new) | Status (new) | Name, Code, Address, Status |

## `useDataTable` Hook Design

```ts
interface UseDataTableOptions<T> {
  searchFields?: (row: T) => string[]  // strings to match the search term against
  initialSort?: { key: string; direction: 'asc' | 'desc' }
  initialRowsPerPage?: number
}

interface UseDataTableResult<T> {
  search: string
  setSearch: (value: string) => void
  sortKey: string | null
  sortDirection: 'asc' | 'desc'
  handleSort: (key: string) => void          // toggles direction if same key, else switches key + resets to 'asc'
  page: number
  rowsPerPage: number
  handlePageChange: (page: number) => void
  handleRowsPerPageChange: (rowsPerPage: number) => void
  pagedRows: T[]                             // final rows to render, after filter -> search -> sort -> paginate
  filteredCount: number                      // total rows after filtering/search, before pagination (for TablePagination's `count`)
}

function useDataTable<T>(
  rows: T[],
  filterFn: (row: T) => boolean,             // page-specific filter predicate (composes all that page's dropdown filters)
  sortComparators: Record<string, (a: T, b: T) => number>,
  options?: UseDataTableOptions<T>,
): UseDataTableResult<T>
```

- `filterFn` and `sortComparators` are supplied by each page (they know their own field shapes); the hook only orchestrates *when* to apply them and owns the page/search/sort state.
- Changing search text, any filter, or sort resets `page` back to `0` (standard pagination UX — a filter change that shrinks the result set below the current page would otherwise show a blank page).
- `pagedRows` is computed via `useMemo` keyed on `[rows, search, sortKey, sortDirection, page, rowsPerPage, filterFn, sortComparators]` — recomputes only when an actual input changes, not on every render.

## Per-Page Filter Bar Layout

Departments and Branches currently have no filter bar at all — this phase adds one (search field + Status select), styled consistently with the existing Findings filter bar (`Box` with `gap`/`flexWrap`, matching current MUI defaults — **not** the elevated-`Paper`-card treatment from the Policies premium redesign, since that visual redesign is scoped to Policies only per its own design doc and out-of-scope section; this phase is functional, not another visual redesign pass).

Users' filter bar (new) follows the same plain-`Box` pattern as Findings' existing one — four selects (Department/Branch/Role/Status) + a search field.

## Testing

Same convention as every prior phase: `npx tsc --noEmit`, `npx eslint .`, `npm run build` from `frontend/`, plus a manual browser check per page — log in as `admin@grc.local`/`Admin@12345`, confirm: search filters rows live, each new/existing dropdown filter narrows results correctly (and combines correctly with search + other filters), clicking a column header sorts ascending then descending then back, pagination controls navigate between pages and rows-per-page changes take effect, changing any filter/search/sort resets to page 1, all existing row actions (Edit/Deactivate/View/dialogs) still work exactly as before. No console errors, no page-level horizontal overflow.

## Out of Scope

- Any backend/API change (query params, Prisma `where`/`skip`/`take`).
- Server-side pagination (explicitly declined given current data volumes).
- A generic `<DataTable columns={...}>` rendering component — only the state/logic layer (`useDataTable`) is shared; JSX stays per-page.
- Visual redesign of Departments/Branches/Users/Findings tables to match the Policies premium (soft chips, card wrappers, type icons) — that was explicitly scoped to Policies only in its own design doc; this phase is functional (pagination/sort/search/filter), not another aesthetic pass.
- Persisting filter/sort/pagination state across navigation or reloads (each page resets to its defaults on mount, matching current behavior).
- Multi-column sort, saved filter presets, or exporting filtered results — none of that was requested.
