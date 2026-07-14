# GRC System — Project Scaffold Design

**Date:** 2026-07-14
**Status:** Approved

## Purpose

Establish a working foundation for both halves of the GRC system before any domain
logic (risk register, compliance, audits, etc.) is built:

1. Convert the frontend from JS/JSX to TypeScript/TSX.
2. Scaffold the backend from scratch — it currently has dependencies installed
   (`node_modules`) but zero application code, no `package.json`, and no
   `schema.prisma`.
3. Wire the two together with npm workspaces and a minimal health-check
   integration point.

No domain modules (users, risks, policies, etc.) are in scope. This is
setup-only; the first real feature gets its own spec.

## Current State (as of design time)

- `frontend/`: default Vite + React 18 template (unedited `App.jsx`/`main.jsx`),
  plus Tailwind v4, Bootstrap 5/react-bootstrap/mdb-react-ui-kit, React Router
  v7, axios, sweetalert2, lucide-react, ESLint 9.
- `backend/`: `node_modules` only, installed via some prior `npm install` with
  no `package.json` present. Empty folders: `db/`, `midlleware/` (typo),
  `modules/`, `utils/`, `src/`, `prisma/`. Both Express and Hono installed;
  both `mysql2` and `postgres` drivers installed; Prisma, jsonwebtoken, bcrypt,
  cors, helmet, cookie-parser, compression, morgan, dotenv, nodemon all
  present but unused.
- No git repository initialized anywhere in the project.
- A sibling project (`loan-system/backend`, Laravel) has a local MySQL server
  reachable at `127.0.0.1:3306` with `root` credentials — reused here for the
  new `grc_system_db` database.

## Decisions

| Question | Decision |
|---|---|
| Backend framework | Express (drop Hono) |
| Database | MySQL via Prisma (drop `postgres` driver) |
| Backend language | TypeScript |
| MySQL source | Reuse local server at `127.0.0.1:3306` (same as `loan-system`), new DB `grc_system_db` |
| Frontend TSX migration style | All at once (codebase is trivially small right now) |
| Repo structure | npm workspaces at project root |
| Build order | Backend scaffold first, then frontend TSX migration, same session |

## 1. Repo structure

```
grc-system/
├── package.json          # workspaces: ["frontend", "backend"]; scripts: dev, dev:frontend, dev:backend
├── package-lock.json       # single root lockfile after workspace install
├── frontend/                # workspace
└── backend/                 # workspace
```

`concurrently` (already used in a sibling project) runs `dev:frontend` +
`dev:backend` together for the root `dev` script.

## 2. Backend scaffold (`backend/`)

```
backend/
├── package.json
├── tsconfig.json
├── nodemon.json
├── .env                       # gitignored
├── .env.example
├── prisma/
│   └── schema.prisma           # mysql datasource + generator, no models
└── src/
    ├── server.ts
    ├── app.ts
    ├── db/
    │   └── prisma.ts             # singleton PrismaClient
    ├── middleware/
    │   ├── errorHandler.ts
    │   └── auth.ts                 # verifyJwt stub, unused by any route yet
    ├── modules/
    │   └── health/
    │       └── health.routes.ts    # GET /api/health
    └── utils/
        └── password.ts             # bcrypt hash/compare helpers
```

- Dev execution via `tsx` (nodemon watches `src/**/*.ts`); `tsc` powers the
  `build` script → `dist/`.
- Express middleware order in `app.ts`: `helmet()` → `cors()` →
  `compression()` → `morgan('dev')` → `express.json()` → `cookieParser()` →
  routes → `errorHandler`.
- `schema.prisma`: `mysql` datasource pointed at `DATABASE_URL`, generator
  block, **no models**. Health route proves DB connectivity via
  `` $queryRaw`SELECT 1` `` rather than a real model query.
- `.env`: `DATABASE_URL="mysql://root:<password>@127.0.0.1:3306/grc_system_db"`,
  `PORT=4000`, `JWT_SECRET=<generated>`, `NODE_ENV=development`.
  `grc_system_db` is created fresh on the existing local MySQL server.
- Auth stub: `middleware/auth.ts` exports `verifyJwt` (checks
  `Authorization: Bearer` header or cookie, verifies via `jsonwebtoken`,
  attaches `req.user`); `utils/password.ts` exports `hashPassword` /
  `comparePassword` via `bcrypt`. Neither is wired to a route — ready for the
  first real auth/users module.
- `hono` and `postgres` packages removed (`npm uninstall`).

## 3. Frontend TSX migration (`frontend/`)

- Rename `src/App.jsx` → `src/App.tsx`, `src/main.jsx` → `src/main.tsx`
  (currently unedited Vite template — rename + minimal typing only, e.g.
  `useState<number>(0)`).
- Add `tsconfig.json`, `tsconfig.node.json`, `src/vite-env.d.ts`.
- `vite.config.js` → `vite.config.ts`.
- `index.html` script tag: `/src/main.jsx` → `/src/main.tsx`.
- Add `typescript` devDependency (`@types/react`/`@types/react-dom` already
  present).
- `eslint.config.js` gets TypeScript-ESLint parser/plugin added.
- No changes to Tailwind, Bootstrap/react-bootstrap/mdb-react-ui-kit,
  react-router-dom, axios, sweetalert2, lucide-react.

## 4. Integration & verification

- Frontend gets `VITE_API_URL=http://localhost:4000` and
  `src/lib/api.ts` exporting a configured `axios` instance (not consumed by
  any component yet).
- Verification steps (manual, no automated tests yet — nothing to test until
  a real feature exists):
  1. `npm install` at root.
  2. Create `grc_system_db` on the local MySQL server.
  3. `npm run dev:backend`; `curl localhost:4000/api/health` →
     `{ status: "ok", db: "connected" }`.
  4. `npm run dev:frontend`; confirm Vite serves the renamed TSX app with no
     console/type errors.
  5. `npm run build` in both workspaces; confirm zero TypeScript errors.
- `errorHandler` middleware returns a consistent `{ error: string }` shape
  instead of leaking stack traces. The health route reports `db: "error"`
  in its JSON body (still HTTP 200 — the server process is up even if the DB
  isn't) rather than crashing the request.

## Out of scope

- Any domain module (risk register, policies, audits, users/roles beyond the
  auth *utility* stubs).
- Automated test setup (Vitest/Jest) — proposed alongside the first real
  feature.
- CI/CD, deployment configuration.
