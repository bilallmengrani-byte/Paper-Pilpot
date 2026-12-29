# PaperPilot — Repository Audit (Phase 01)

**Audit date:** 2026-12-29  
**Scope:** Baseline inspection of the current repository before any feature implementation.

---

## 1. Repository Structure & Type

This repository is a **single-application web starter**, not a monorepo.

```text
/
├── .env.example          # Environment variable template (GEMINI_API_KEY, APP_URL)
├── .gitignore            # Ignores node_modules, build, dist, coverage, .env* (except .env.example)
├── bun.lock              # Bun lockfile (package name currently "react-example" inside lockfile)
├── index.html            # Vite HTML entry point (updated to PaperPilot metadata in Phase 01)
├── metadata.json         # App descriptor (updated to PaperPilot in Phase 01)
├── package.json          # Single package manifest (React 19 + Vite 8 + Tailwind v4 + Express)
├── tsconfig.json         # TypeScript configuration (non-strict baseline)
├── vite.config.ts        # Vite bundler config with React, Tailwind v4, and asset copy plugin
├── public/
│   └── assets/aistudio/
│       ├── PRD_bfd2e6db.md
│       ├── ARCHITECTURE_1bce38e5.md
│       └── UI-UX-SPEC_e996fa60.md
└── src/
    ├── App.tsx           # Empty placeholder component (`return <div></div>;`)
    ├── index.css         # Tailwind v4 import only (`@import "tailwindcss";`)
    └── main.tsx          # React root mount
```

### Monorepo / Multi-app Status

- **Monorepo:** No (`pnpm-workspace.yaml`, `turbo.json`, `apps/`, and `packages/` do not exist).
- **Web app:** Exists only as an empty React + Vite SPA shell (`src/App.tsx` renders an empty `<div>`).
- **Mobile app (React Native / Expo):** Does **not** exist.
- **Backend / API server (`server.ts`):** Does **not** exist, although `express` and `@types/express` are pre-installed.

---

## 2. Runtime, Package Manager & Dependencies

| Tool / Runtime  | Detected Status                                         |
| --------------- | ------------------------------------------------------- |
| Node.js         | `v22.24.0`                                              |
| npm             | `10.9.9`                                                |
| Bun             | `1.4.5` (`bun.lock` present)                            |
| pnpm            | Not installed                                           |
| `node_modules/` | Present                                                 |
| Git repository  | Not initialised (`.git/` missing; no remote configured) |

### Installed Dependencies (`package.json`)

- **Runtime:** `@google/genai@^2.4.0`, `@tailwindcss/vite@^4.3.3`, `@vitejs/plugin-react@^6.1.1`, `dotenv@^17.2.3`, `express@^4.21.2`, `lucide-react@^0.546.0`, `react@^19.0.1`, `react-dom@^19.0.1`, `vite@^8.3.0` (resolved `8.4.6`).
- **Dev:** `@types/express@^4.17.21`, `@types/node@^22.14.0`, `@types/react@^19.3.0`, `@types/react-dom@^19.3.0`, `autoprefixer@^10.4.21`, `esbuild@^0.25.0`, `tailwindcss@^4.3.3`, `tsx@^4.21.0`, `typescript@^7.0.2`.

### Missing Planned Dependencies (not installed yet)

- `zod` (shared runtime validation)
- `recharts` (analytics charts)
- `pdfjs-dist` (web PDF rendering)
- `@supabase/supabase-js` (if connecting Supabase; see Section 6)
- Test runner (`vitest`, `@testing-library/react`, etc.)
- Formatter / JS linter (`eslint`, `prettier`)

### Scripts (`package.json`)

- `dev`: `vite --port=3000 --host=0.0.0.0`
- `build`: `vite build`
- `preview`: `vite preview`
- `clean`: `rm -rf dist server.js`
- `lint`: `tsc --noEmit` (type-check only; no ESLint rules configured)
- `test`: **Missing**
- `format`: **Missing**

---

## 3. Existing Working Code vs. Placeholders

### Working & Preserved Configuration

- `vite.config.ts` — Working Vite 8 config with `@vitejs/plugin-react`, `@tailwindcss/vite`, React dedupe/pre-bundling, `@` path alias, and `copy-unbundled-src-assets` build plugin.
- `tsconfig.json` — Working TypeScript config for Vite client builds (`noEmit: true`, `jsx: react-jsx`, `isolatedModules: true`).
- `src/main.tsx` — Working React 19 `createRoot` entry point.
- `src/index.css` — Working Tailwind CSS v4 entry (`@import "tailwindcss";`).
- `.gitignore` — Properly ignores `node_modules/`, `build/`, `dist/`, `coverage/`, `.env*` while keeping `.env.example`.

### Placeholders (Not Implemented Features)

- `src/App.tsx` — Empty `<div></div>` placeholder.
- Zero routes, screens, components, stores, hooks, API endpoints, database schemas, or tests exist.

### Template Branding Cleanup Completed in Phase 01

- `index.html`: Replaced placeholder title/meta tags with `PaperPilot` metadata.
- `metadata.json`: Populated `name` and `description` for `PaperPilot` (preserved `majorCapabilities` required by the runtime).
- `.env.example`: Replaced template platform comments with neutral PaperPilot documentation.
- `package.json`: Renamed package from `react-example` to `paperpilot`.
- **Remaining references left intentionally untouched to avoid altering runtime/lockfiles:**
  - `vite.config.ts:43` contains a comment explaining the `DISABLE_HMR` guard (runtime config left untouched).
  - `bun.lock:6` records the previous lockfile package name `react-example` (will refresh on next dependency install).
  - `public/assets/aistudio/*` holds the original uploaded spec documents (kept intact; see Section 5).

---

## 4. Supabase, Database, Auth & Storage Inspection

| Area                                | Current State                              |
| ----------------------------------- | ------------------------------------------ |
| `supabase/` directory               | Missing                                    |
| Database migrations                 | None                                       |
| PostgreSQL schema / types           | None                                       |
| Authentication                      | None                                       |
| Row Level Security (RLS)            | None                                       |
| Private file storage buckets        | None                                       |
| Realtime subscriptions              | None                                       |
| Supabase env vars in `.env.example` | None (`GEMINI_API_KEY` and `APP_URL` only) |

---

## 5. Baseline Checks & Actual Results

All safe baseline checks were executed before editing docs:

| Check             | Command                                  | Exit Code       | Actual Result                                                                                                                                                                                                                                      |
| ----------------- | ---------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime versions  | `node -v && npm -v && bun -v && pnpm -v` | `0`             | Node `v22.24.0`, npm `10.9.9`, bun `1.4.5`, pnpm **not found**                                                                                                                                                                                     |
| Install status    | `[ -d node_modules ]`                    | `0`             | `node_modules: present`                                                                                                                                                                                                                            |
| Git status        | `git status -s`                          | `128` (handled) | `fatal: not a git repository (or any of the parent directories): .git`                                                                                                                                                                             |
| Type check / lint | `npm run lint` (`tsc --noEmit`)          | `0`             | Passed with no errors                                                                                                                                                                                                                              |
| Production build  | `npm run build` (`vite build`)           | `0`             | Passed in 386 ms (`dist/index.html` 0.76 kB, `dist/assets/index-CQ02pdR7.css` 4.28 kB, `dist/assets/index-Djdnx5vO.js` 425.56 kB). Emitted one non-fatal Vite 8 warning: `vite.config.ts:22:40` uses `__dirname` instead of `import.meta.dirname`. |
| Tests             | —                                        | N/A             | No test script or test runner configured                                                                                                                                                                                                           |

---

## 6. Comparison with Product Specification Documents

Source documents currently reside at:

- `public/assets/aistudio/PRD_bfd2e6db.md` (expected path in prompt: `docs/PRD.md`)
- `public/assets/aistudio/ARCHITECTURE_1bce38e5.md` (expected path in prompt: `docs/ARCHITECTURE.md`)
- `public/assets/aistudio/UI-UX-SPEC_e996fa60.md` (expected path in prompt: `docs/UI-UX-SPEC.md`)

### Architectural & Specification Gaps

1. **Stack Mismatch (Major):**
   - `ARCHITECTURE.md` specifies **Next.js + React Native (Expo) + pnpm + Turborepo + Supabase + PostgreSQL + Vercel**.
   - The actual workspace is a **single React 19 + Vite 8 + Tailwind v4 SPA** with optional Express backend (`server.ts`) and **no pnpm, Turborepo, Next.js, Expo, or Supabase**.
   - **Why not rewrite immediately:** The host runtime expects a Vite/Express app on port 3000. Rewriting the root into a pnpm/Turborepo Next.js monorepo would break the runnable preview environment.

2. **TypeScript Strictness Gap:**
   - `tsconfig.json` lacks `"strict": true`, `"noUncheckedIndexedAccess": true`, and `"noFallthroughCasesInSwitch": true`.

3. **Backend & Data Persistence Gap:**
   - No database, auth, RLS policies, or private file storage exist.
   - No `server.ts` exists yet to proxy optional server-side AI marking calls without exposing `GEMINI_API_KEY`.

4. **Missing Domain Engines & UI System:**
   - None of the documented domain modules (`exam-engine`, `mistake-engine`, `revision-engine`, `analytics-engine`, `ai`, `design-tokens`) exist.
   - None of the 15 screens specified in `UI-UX-SPEC.md` exist.

5. **Version Control / GitHub Sync Gap:**
   - There is no `.git` directory or configured remote in this runtime. Automatic commits/pushes cannot be executed directly via shell commands; repository syncing must use the workspace GitHub integration.

---

## 7. Document Conflicts & Ambiguities (Recommended Resolutions)

| Topic                                    | Conflict / Ambiguity                                                                                                                                                                                      | Smallest Sensible Resolution                                                                                                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tagline vs. Hero headline**            | `PRD.md`: _"Prepare smarter. Understand better. Perform confidently."_ vs. `UI-UX-SPEC.md` hero: _"Prepare smarter. Not harder."_                                                                         | Use _"Prepare smarter. Not harder."_ as the Landing hero headline and _"Prepare smarter. Understand better. Perform confidently."_ as the brand tagline.                                                                                                            |
| **Navigation bottom section**            | `PRD.md` lists `Account: Profile, Settings, Notifications`; `UI-UX-SPEC.md` lists `BOTTOM: Settings, Profile`.                                                                                            | Follow `UI-UX-SPEC.md` for sidebar (`Settings`, `Profile`) and expose `Notifications` via the top header bar and Settings screen.                                                                                                                                   |
| **Sample data vs. no fake data**         | Earlier clarifying answer requested rich sample data, whereas the Master Prompt and `UI-UX-SPEC.md` prohibit inventing student marks/activity/Cambridge papers and require clear `Sample Data` labelling. | Default authenticated/fresh profiles to honest empty states, and offer an explicit **"Load clearly-labelled sample workspace"** action (using strictly original, non-official demo records badged `Sample Data`).                                                   |
| **Specification document paths**         | Prompt cites `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/UI-UX-SPEC.md`; files live in `public/assets/aistudio/` with hashed names.                                                                      | Preserve the uploaded files in `public/assets/aistudio/` so no asset paths break; optionally mirror read-only copies to `docs/` only if needed, with this audit documenting their exact source paths.                                                               |
| **Database backend in this environment** | `ARCHITECTURE.md` specifies Supabase + PostgreSQL, but no Supabase project/CLI/env vars exist here.                                                                                                       | Design a typed repository interface (`src/lib/repositories/`) with SQL migrations prepared in `supabase/migrations/` and a working local/server persistence adapter so core learning loops work immediately and Supabase can be connected cleanly when provisioned. |

---

## 8. Security & Hygiene Findings

- **No exposed secrets:** `.env.example` contains placeholders only; `.gitignore` blocks `.env*`.
- **Server-side AI rule:** `GEMINI_API_KEY` must **only** be read in a future `server.ts` `/api/ai/*` route, never prefixed with `VITE_` or imported into client code.
- **No fabricated Cambridge material:** Future library seeds must contain only permitted metadata, safe links, or clearly labelled original sample practice items — never scraped or official-looking exam PDFs/mark schemes.
- **Duplicate / abandoned code:** None found beyond the blank template starter (`src/App.tsx`).
- **Minor bundler warning:** `vite.config.ts:22:40` uses `__dirname`; keep as-is unless updating Vite config separately.
- **No tests or JS linter:** Add `vitest` and strict `tsc` checks before implementing core domain engines so business logic and state transitions are verified continuously.
