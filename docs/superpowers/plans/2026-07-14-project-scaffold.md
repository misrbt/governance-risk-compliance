# GRC System Scaffold — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `grc-system/` from "dependencies installed, no code" (backend) and "unedited Vite template" (frontend) into a working, connected TypeScript scaffold with no domain logic yet.

**Architecture:** npm workspaces at the project root wrapping two workspaces — `backend` (Express 5 + TypeScript + Prisma/MySQL, run via `tsx`) and `frontend` (Vite + React 18 + TypeScript, `.tsx`). The only connection point between them is a `GET /api/health` endpoint the frontend's `axios` client is wired to call (not yet invoked by any component).

**Tech Stack:** Express 5.2.1, Prisma 7.3.0 / `@prisma/client` 7.3.0, `mysql2` 3.15.3, TypeScript (latest, added fresh), `tsx` (dev runner), `nodemon` 3.1.11, `jsonwebtoken` 9.0.3, `bcrypt` 6.0.0, `cors` 2.8.6, `helmet` 8.1.0, `compression` 1.8.1, `morgan` 1.10.1, `cookie-parser` 1.4.7, `dotenv` 17.2.3 — React 18.3.1, Vite 7 (rolldown-vite), React Router 7, Tailwind v4, Bootstrap 5, axios, ESLint 9 flat config.

## Global Constraints

- Git was initialized after this plan was originally written, with one baseline commit (`Initialize repository with existing frontend scaffold and scaffold design docs`) containing the pre-existing frontend template files and the spec/plan docs. **Each task should end with its own commit** covering only that task's files, after its verification step passes — task steps below don't spell out a commit step individually, but one is expected per task per the standard implementer workflow.
- No domain modules (users, risks, policies, audits) are in scope. Do not add Prisma models, auth routes, or business logic beyond the stubs specified here.
- No automated test framework (Vitest/Jest) is being installed — verification is manual/smoke-level per the design spec (`docs/superpowers/specs/2026-07-14-project-scaffold-design.md`, section 4).
- MySQL target: local server at `127.0.0.1:3306`, user `root`, password `@Abc_123` (reused from `loan-system/backend/.env`), new database `grc_system_db`.
- Backend workspace is TypeScript, ESM (`"type": "module"`), using `NodeNext` module resolution — every relative import between backend `src/` files must use an explicit `.js` extension (this is correct even though the source files are `.ts`; it's what lets both `tsx` at dev time and plain `node dist/*.js` at run time resolve the same import).
- Frontend workspace stays exactly as-is functionally (Tailwind, Bootstrap, React Router, axios, sweetalert2, lucide-react) — TSX migration is a rename + typing pass, not a behavior change.

---

### Task 1: Root npm workspace

**Files:**
- Create: `package.json` (project root)
- Create: `.gitignore` (project root)

**Interfaces:**
- Produces: root `dev`, `dev:frontend`, `dev:backend`, `build` scripts that later tasks' verification steps rely on.

- [ ] **Step 1: Write the root `.gitignore`**

```
node_modules
dist
.env
!.env.example
*.log
```

- [ ] **Step 2: Write the root `package.json`**

```json
{
  "name": "grc-system",
  "private": true,
  "version": "0.0.0",
  "workspaces": [
    "frontend",
    "backend"
  ],
  "scripts": {
    "dev": "concurrently -n frontend,backend -c blue,green \"npm:dev:frontend\" \"npm:dev:backend\"",
    "dev:frontend": "npm run dev --workspace=frontend",
    "dev:backend": "npm run dev --workspace=backend",
    "build": "npm run build --workspace=frontend && npm run build --workspace=backend"
  }
}
```

- [ ] **Step 3: Add `concurrently` as a root dev dependency**

Run (from project root `C:/www/project/grc-system`):
```bash
npm install --save-dev concurrently
```
Expected: installs successfully, adds a `devDependencies.concurrently` entry to the root `package.json`, creates/updates root `package-lock.json`. This step only touches the root — `frontend/` and `backend/` aren't valid npm workspaces yet (backend has no `package.json` until Task 2), so don't run a bare `npm install` at the root yet; that happens in Task 2 once both workspaces have manifests.

---

### Task 2: Backend package.json, TypeScript tooling, dependency cleanup

**Files:**
- Create: `backend/package.json`
- Create: `backend/tsconfig.json`
- Create: `backend/nodemon.json`
- Create: `backend/.gitignore`
- Remove (empty, superseded by `backend/src/*` structure created in later tasks): `backend/db/`, `backend/midlleware/`, `backend/modules/`, `backend/utils/`

**Interfaces:**
- Produces: `npm run dev` (nodemon + tsx), `npm run build` (tsc → `dist/`), `npm run start` (`node dist/server.js`) scripts in `backend/`, used by Task 5's and Task 9's verification steps.
- Consumes: nothing from Task 1 directly, but is required before Task 1's root `npm install` can succeed cleanly across both workspaces.

- [ ] **Step 1: Remove the obsolete empty root-level backend folders**

These are leftover scaffolding from before this plan; the real structure lives under `backend/src/` (created in Tasks 3–5).

```bash
rmdir "C:/www/project/grc-system/backend/db"
rmdir "C:/www/project/grc-system/backend/midlleware"
rmdir "C:/www/project/grc-system/backend/modules"
rmdir "C:/www/project/grc-system/backend/utils"
```
Expected: all four commands succeed silently (folders were empty).

- [ ] **Step 2: Write `backend/.gitignore`**

```
node_modules
dist
.env
!.env.example
```

- [ ] **Step 3: Write `backend/package.json`**

Versions below match what's already physically present in `backend/node_modules` (confirmed via `require(...).version` on each package's own `package.json`) — this makes the manifest match reality instead of forcing an unnecessary re-resolve of packages already installed.

```json
{
  "name": "backend",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "nodemon",
    "build": "tsc",
    "start": "node dist/server.js"
  },
  "dependencies": {
    "@prisma/client": "7.3.0",
    "bcrypt": "6.0.0",
    "compression": "1.8.1",
    "cookie-parser": "1.4.7",
    "cors": "2.8.6",
    "dotenv": "17.2.3",
    "express": "5.2.1",
    "helmet": "8.1.0",
    "jsonwebtoken": "9.0.3",
    "morgan": "1.10.1",
    "mysql2": "3.15.3"
  },
  "devDependencies": {
    "@types/bcrypt": "^6.0.0",
    "@types/compression": "^1.8.1",
    "@types/cookie-parser": "^1.4.9",
    "@types/cors": "^2.8.19",
    "@types/express": "^5.0.3",
    "@types/jsonwebtoken": "^9.0.10",
    "@types/morgan": "^1.9.10",
    "@types/node": "^24.3.1",
    "nodemon": "3.1.11",
    "prisma": "7.3.0",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2"
  }
}
```

- [ ] **Step 4: Write `backend/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "outDir": "dist",
    "rootDir": "src",
    "noEmitOnError": true
  },
  "include": ["src"]
}
```

- [ ] **Step 5: Write `backend/nodemon.json`**

```json
{
  "watch": ["src"],
  "ext": "ts",
  "exec": "tsx src/server.ts"
}
```

- [ ] **Step 6: Install and reconcile backend dependencies from the project root**

```bash
cd "C:/www/project/grc-system"
npm install
```
Expected: npm resolves both workspaces (`frontend` already had a `package.json`; `backend` now does too), installs the new devDependencies (`typescript`, `tsx`, `@types/*`) that weren't previously present, and hoists shared deps to the root `node_modules`. No errors. A root `package-lock.json` is created/updated covering both workspaces.

- [ ] **Step 7: Remove the unused `hono` and `postgres` packages from the backend**

```bash
npm uninstall hono postgres --workspace=backend
```
Expected: command succeeds. `backend/node_modules/hono` and `backend/node_modules/postgres` (or their hoisted root equivalents) are removed. Neither package appears in `backend/package.json` (they were never declared there in Step 3, so this is just cleaning up leftover installed files) — verify with:
```bash
node -e "require.resolve('hono')" 2>&1 || echo "hono removed: OK"
node -e "require.resolve('postgres')" 2>&1 || echo "postgres removed: OK"
```
Expected output: both `"... removed: OK"` lines print (the `require.resolve` calls fail, confirming the packages are gone).

- [ ] **Step 8: Verify the backend TypeScript config is valid**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```
Expected: exits with code 0 and no output (there's no `src/` content yet, so there's nothing to type-check, but this confirms `tsconfig.json` itself parses and `typescript` is resolvable).

---

### Task 3: Backend Prisma schema, environment files, MySQL database

**Files:**
- Create: `backend/prisma/schema.prisma`
- Create: `backend/.env` (gitignored — real local values)
- Create: `backend/.env.example` (committed template)

**Interfaces:**
- Produces: `DATABASE_URL`, `PORT`, `JWT_SECRET`, `NODE_ENV` environment variables that `backend/src/db/prisma.ts` (Task 4) and `backend/src/server.ts` (Task 5) read via `process.env`.
- Produces: a running `grc_system_db` database on the local MySQL server that Task 5's health-check verification queries against.
- Consumes: `backend/package.json`'s `prisma` devDependency from Task 2 (needed to run `npx prisma generate`).

- [ ] **Step 1: Write `backend/prisma/schema.prisma`**

No models yet — this is a valid, connectable Prisma schema with zero domain content, matching the "setup only" scope.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}
```

- [ ] **Step 2: Generate a random JWT secret**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Copy the printed 64-character hex string — it's used as `JWT_SECRET` in Step 3 below. (Example shape: `a1b2c3...` — always regenerate your own; don't reuse this example.)

- [ ] **Step 3: Write `backend/.env`**

Replace `<GENERATED_SECRET>` with the value printed in Step 2.

```
DATABASE_URL="mysql://root:@Abc_123@127.0.0.1:3306/grc_system_db"
PORT=4000
JWT_SECRET=<GENERATED_SECRET>
NODE_ENV=development
```

- [ ] **Step 4: Write `backend/.env.example`**

```
DATABASE_URL="mysql://root:CHANGE_ME@127.0.0.1:3306/grc_system_db"
PORT=4000
JWT_SECRET=CHANGE_ME
NODE_ENV=development
```

- [ ] **Step 5: Create the `grc_system_db` database on the local MySQL server**

Write a one-off CommonJS script (the `.cjs` extension forces CommonJS regardless of `backend/package.json`'s `"type": "module"`, avoiding any ESM/CJS ambiguity):

Create `backend/scripts/create-db.cjs`:
```js
const mysql = require('mysql2/promise');

async function main() {
  const connection = await mysql.createConnection({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '@Abc_123',
  });
  await connection.query('CREATE DATABASE IF NOT EXISTS grc_system_db');
  console.log('Database ready: grc_system_db');
  await connection.end();
}

main();
```

Run it:
```bash
cd "C:/www/project/grc-system/backend"
node scripts/create-db.cjs
```
Expected output: `Database ready: grc_system_db`

Then delete the one-off script (its only purpose was this one-time setup, and it contains a plaintext credential that shouldn't linger as a file even though it's gitignored):
```bash
rm "C:/www/project/grc-system/backend/scripts/create-db.cjs"
rmdir "C:/www/project/grc-system/backend/scripts" 2>/dev/null || true
```

- [ ] **Step 6: Generate the Prisma Client against the new schema**

```bash
cd "C:/www/project/grc-system/backend"
npx prisma generate
```
Expected: output ending in something like `✔ Generated Prisma Client ... in backend/node_modules/@prisma/client`, exit code 0. This populates the previously-empty `@prisma/client` shell with a client generated for the `mysql` provider (no models, so the generated client only exposes `$queryRaw`/`$connect`/`$disconnect` — that's expected and sufficient for the health check in Task 5).

---

### Task 4: Backend core building blocks (db, middleware, utils)

**Files:**
- Create: `backend/src/db/prisma.ts`
- Create: `backend/src/middleware/errorHandler.ts`
- Create: `backend/src/middleware/auth.ts`
- Create: `backend/src/utils/password.ts`

**Interfaces:**
- Consumes: `@prisma/client`'s generated `PrismaClient` (Task 3), `JWT_SECRET` env var (Task 3).
- Produces:
  - `export const prisma: PrismaClient` from `src/db/prisma.ts` — imported by `src/modules/health/health.routes.ts` (Task 5).
  - `export function errorHandler(err, req, res, next): void` from `src/middleware/errorHandler.ts` — mounted last in `src/app.ts` (Task 5).
  - `export function verifyJwt(req, res, next): void` and `export interface AuthenticatedRequest extends Request { user?: string | JwtPayload }` from `src/middleware/auth.ts` — not consumed by any route yet (auth/users is a future module), but must type-check standalone.
  - `export function hashPassword(plain: string): Promise<string>` and `export function comparePassword(plain: string, hash: string): Promise<boolean>` from `src/utils/password.ts` — not consumed yet, same reasoning.

- [ ] **Step 1: Write `backend/src/db/prisma.ts`**

```ts
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
```

- [ ] **Step 2: Write `backend/src/middleware/errorHandler.ts`**

```ts
import type { NextFunction, Request, Response } from 'express';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const message = err instanceof Error ? err.message : 'Internal server error';
  console.error(err);
  res.status(500).json({ error: message });
}
```

- [ ] **Step 3: Write `backend/src/middleware/auth.ts`**

```ts
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';

export interface AuthenticatedRequest extends Request {
  user?: string | jwt.JwtPayload;
}

export function verifyJwt(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const token = bearerToken ?? (req.cookies?.token as string | undefined);

  if (!token) {
    res.status(401).json({ error: 'Missing authentication token' });
    return;
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET as string);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
```

- [ ] **Step 4: Write `backend/src/utils/password.ts`**

```ts
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
```

- [ ] **Step 5: Type-check the new files**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```
Expected: exits with code 0, no output. (If `req.cookies` errors as unknown, it's because `cookie-parser`'s types augment the `Request` type only when imported somewhere in the compiled graph — this file only reads `req.cookies?.token` behind an optional chain into a local `as string | undefined` cast, so it type-checks even before `cookie-parser` is wired into `app.ts` in Task 5.)

---

### Task 5: Backend Express app, server entry, health route

**Files:**
- Create: `backend/src/modules/health/health.routes.ts`
- Create: `backend/src/app.ts`
- Create: `backend/src/server.ts`

**Interfaces:**
- Consumes: `prisma` from `src/db/prisma.ts`, `errorHandler` from `src/middleware/errorHandler.ts` (both Task 4).
- Produces: a running HTTP server on `PORT` (default 4000) with `GET /api/health` — this is what Task 9's end-to-end verification and the frontend's `src/lib/api.ts` (Task 8) target.

- [ ] **Step 1: Write `backend/src/modules/health/health.routes.ts`**

```ts
import { Router } from 'express';
import { prisma } from '../../db/prisma.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    console.error('Health check DB failure:', err);
    res.status(200).json({ status: 'ok', db: 'error' });
  }
});
```

- [ ] **Step 2: Write `backend/src/app.ts`**

```ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { healthRouter } from './modules/health/health.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(compression());
  app.use(morgan('dev'));
  app.use(express.json());
  app.use(cookieParser());

  app.use('/api', healthRouter);

  app.use(errorHandler);

  return app;
}
```

- [ ] **Step 3: Write `backend/src/server.ts`**

```ts
import 'dotenv/config';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 4000;
const app = createApp();

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
```

- [ ] **Step 4: Type-check the full backend**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```
Expected: exits with code 0, no output.

- [ ] **Step 5: Start the dev server and verify the health endpoint**

```bash
cd "C:/www/project/grc-system/backend"
npm run dev
```
Expected startup output includes `Server listening on http://localhost:4000` (via nodemon/tsx). Leave it running, then in a second terminal:
```bash
curl -s http://localhost:4000/api/health
```
Expected output: `{"status":"ok","db":"connected"}` — if `db` comes back `"error"` instead, the MySQL connection details in `backend/.env` don't match Task 3's Step 5 database creation; double-check `DATABASE_URL` before moving on. Stop the dev server (Ctrl+C) once confirmed.

---

### Task 6: Frontend TypeScript tooling

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/tsconfig.node.json`
- Create: `frontend/src/vite-env.d.ts`

**Interfaces:**
- Produces: TypeScript compiler config that Task 7's renamed `.tsx`/`.ts` files and Task 9's `npm run build` verification rely on.

- [ ] **Step 1: Add `typescript` and `typescript-eslint` as frontend devDependencies**

```bash
cd "C:/www/project/grc-system"
npm install --save-dev typescript typescript-eslint --workspace=frontend
```
Expected: installs successfully; `frontend/package.json`'s `devDependencies` gains `typescript` and `typescript-eslint` entries with resolved version numbers (don't hardcode versions here — let npm pick current stable releases). `@types/react` and `@types/react-dom` are already present from the original template and don't need reinstalling.

- [ ] **Step 2: Write `frontend/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

- [ ] **Step 3: Write `frontend/tsconfig.node.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
```

- [ ] **Step 4: Write `frontend/src/vite-env.d.ts`**

```ts
/// <reference types="vite/client" />
```

- [ ] **Step 5: Verify the TypeScript configs parse**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.node.json
```
Expected: exits with code 0. (Running the app-level `tsconfig.json` check is deferred to Task 7, since `src/App.tsx`/`src/main.tsx` don't exist until then — right now `src/App.jsx`/`src/main.jsx` are still the live files.)

---

### Task 7: Frontend TSX migration

**Files:**
- Create: `frontend/src/App.tsx` (replaces `frontend/src/App.jsx`)
- Create: `frontend/src/main.tsx` (replaces `frontend/src/main.jsx`)
- Create: `frontend/vite.config.ts` (replaces `frontend/vite.config.js`)
- Modify: `frontend/index.html`
- Modify: `frontend/eslint.config.js`

**Interfaces:**
- Consumes: `frontend/tsconfig.json` (Task 6).
- Produces: a working `.tsx` Vite React app — verified by `npm run build` and `npm run dev` in Task 9.

- [ ] **Step 1: Create `frontend/src/App.tsx` with typed content from the current `App.jsx`**

```tsx
import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'

function App() {
  const [count, setCount] = useState<number>(0)

  return (
    <>
      <div>
        <a href="https://vite.dev" target="_blank">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>
      <h1>Vite + React</h1>
      <div className="card">
        <button onClick={() => setCount((count) => count + 1)}>
          count is {count}
        </button>
        <p>
          Edit <code>src/App.tsx</code> and save to test HMR
        </p>
      </div>
      <p className="read-the-docs">
        Click on the Vite and React logos to learn more
      </p>
    </>
  )
}

export default App
```

Delete the old file:
```bash
rm "C:/www/project/grc-system/frontend/src/App.jsx"
```

- [ ] **Step 2: Create `frontend/src/main.tsx` with typed content from the current `main.jsx`**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

Delete the old file:
```bash
rm "C:/www/project/grc-system/frontend/src/main.jsx"
```

- [ ] **Step 3: Create `frontend/vite.config.ts`** (same content as the current `vite.config.js`, just typed — no plugin/behavior changes)

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
})
```

Delete the old file:
```bash
rm "C:/www/project/grc-system/frontend/vite.config.js"
```

- [ ] **Step 4: Update `frontend/index.html`'s script tag**

Change:
```html
    <script type="module" src="/src/main.jsx"></script>
```
to:
```html
    <script type="module" src="/src/main.tsx"></script>
```

- [ ] **Step 5: Update `frontend/eslint.config.js` to lint `.ts`/`.tsx` files**

```js
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { globalIgnores } from 'eslint/config'

export default tseslint.config(
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
)
```

- [ ] **Step 6: Type-check the full frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
```
Expected: exits with code 0, no output.

- [ ] **Step 7: Lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx eslint .
```
Expected: exits with code 0, no output (no lint errors).

- [ ] **Step 8: Build the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npm run build
```
Expected: exits with code 0, prints Vite build output ending in something like `✓ built in ...`, produces `frontend/dist/`.

---

### Task 8: Frontend API client wiring

**Files:**
- Create: `frontend/src/lib/api.ts`
- Create: `frontend/.env` (gitignored)
- Create: `frontend/.env.example`
- Modify: `frontend/.gitignore` (confirm `.env` is covered; the existing template `.gitignore` already ignores `.env` files by default — verify, don't duplicate if already present)

**Interfaces:**
- Produces: `export const api: AxiosInstance` from `frontend/src/lib/api.ts` — not consumed by any component yet (no domain UI exists), but ready for the first real feature to `import { api } from '../lib/api'` and call `/api/...` endpoints.
- Consumes: nothing from earlier tasks directly; targets the backend's `PORT` from Task 3 (4000) via `VITE_API_URL`.

- [ ] **Step 1: Check `frontend/.gitignore` already ignores env files**

```bash
grep -n "\.env" "C:/www/project/grc-system/frontend/.gitignore"
```
Expected: at least one line matching (the default Vite template `.gitignore` includes `.env*.local` and similar patterns). If `.env` (no suffix) isn't covered, append it:
```bash
echo ".env" >> "C:/www/project/grc-system/frontend/.gitignore"
```

- [ ] **Step 2: Write `frontend/.env`**

```
VITE_API_URL=http://localhost:4000
```

- [ ] **Step 3: Write `frontend/.env.example`**

```
VITE_API_URL=http://localhost:4000
```

- [ ] **Step 4: Write `frontend/src/lib/api.ts`**

```ts
import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
})
```

- [ ] **Step 5: Type-check the frontend again**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
```
Expected: exits with code 0, no output. (`import.meta.env.VITE_API_URL` type-checks because of the `/// <reference types="vite/client" />` in `src/vite-env.d.ts` from Task 6.)

---

### Task 9: Full integration verification

**Files:**
- None created or modified — this task only runs verification commands across both workspaces.

**Interfaces:**
- Consumes: everything from Tasks 1–8.

- [ ] **Step 1: Clean install from the root**

```bash
cd "C:/www/project/grc-system"
rm -rf node_modules frontend/node_modules backend/node_modules
npm install
```
Expected: exits with code 0. Confirms the workspace setup is self-sufficient from a cold start, not dependent on leftover state from earlier tasks' incremental installs.

- [ ] **Step 2: Regenerate the Prisma Client** (wiped along with `backend/node_modules` in Step 1)

```bash
cd "C:/www/project/grc-system/backend"
npx prisma generate
```
Expected: `✔ Generated Prisma Client ...`, exit code 0.

- [ ] **Step 3: Build both workspaces from the root**

```bash
cd "C:/www/project/grc-system"
npm run build
```
Expected: exits with code 0. Frontend produces `frontend/dist/`; backend produces `backend/dist/server.js` (and the rest of the compiled tree).

- [ ] **Step 4: Run the compiled backend directly (not through tsx)**

```bash
cd "C:/www/project/grc-system/backend"
node dist/server.js
```
Expected: `Server listening on http://localhost:4000`. This proves the `NodeNext` module resolution and `.js`-suffixed relative imports (Global Constraints) actually work under plain Node, not just under `tsx`. In a second terminal:
```bash
curl -s http://localhost:4000/api/health
```
Expected: `{"status":"ok","db":"connected"}`. Stop the server (Ctrl+C).

- [ ] **Step 5: Run both dev servers together from the root**

```bash
cd "C:/www/project/grc-system"
npm run dev
```
Expected: `concurrently` starts both `dev:frontend` (Vite, printing a `Local: http://localhost:5173/` URL) and `dev:backend` (nodemon/tsx, printing `Server listening on http://localhost:4000`) with prefixed, colored log output. Confirm both lines appear, then stop (Ctrl+C).

- [ ] **Step 6: Final manual smoke check in a browser**

Open `http://localhost:5173` (with `npm run dev` still running) and confirm the Vite + React template page renders with no console errors — this is the same unedited template UI as before, just now served from `.tsx` sources.
