# PaperPilot — Implementation Plan (Phase 01)

This plan adapts the documented PaperPilot architecture (`ARCHITECTURE.md`, `PRD.md`, `UI-UX-SPEC.md`) to the actual repository discovered in `docs/REPOSITORY-AUDIT.md` without deleting or rewriting the working Vite + React + TypeScript starter.

---

## 1. Architecture Adaptation Decisions

1. **Incremental Modular Monolith inside the existing Vite + React App:**
   - The current runtime serves a single Vite app on port `3000` with optional Express server (`server.ts`).
   - Instead of converting the root into a `pnpm` + `Turborepo` + `Next.js` monorepo now (which lacks `pnpm` and would break the runtime), we will organise code into strict module boundaries matching the planned packages:
     - `src/design-tokens/` → Design tokens & CSS custom properties (`UI-UX-SPEC.md` dark/light palettes, typography, spacing).
     - `src/shared/` → Shared TypeScript types, Zod schemas, constants (mirrors `packages/shared`).
     - `src/domain/exam-engine/` → Attempt lifecycle, timer, autosave, score calculations (mirrors `packages/exam-engine`).
     - `src/domain/mistake-engine/` → Deterministic recurring-weakness detection & justified recommendations (mirrors `packages/mistake-engine`).
     - `src/domain/revision-engine/` → Topic mastery multi-signal scoring, spaced repetition (SM-2 style), revision planner (mirrors `packages/revision-engine`).
     - `src/domain/analytics-engine/` → Pure aggregation selectors for subject/topic/mistake trends (mirrors `packages/analytics-engine`).
     - `src/domain/ai/` → Provider-agnostic marking request/result types and response validators (mirrors `packages/ai`).
     - `src/lib/repositories/` → Persistence boundary (`StorageAdapter` / repository interfaces) decoupling UI & domain engines from `localStorage`, Express API, or Supabase.
     - `src/components/ui/` & `src/components/layout/` → Reusable accessible UI primitives and shell (desktop sidebar, mobile bottom nav, top bar).
     - `src/features/<module>/` → Feature-owned screens, components, and hooks.
     - `server.ts` (added in Phase 05) → Express server mounting `vite.middlewares` in dev and serving `/api/ai/mark` so `GEMINI_API_KEY` stays strictly server-side.
     - `supabase/migrations/` → Version-controlled PostgreSQL schema & RLS migration SQL aligned with `ARCHITECTURE.md` Section 5.
   - **Future monorepo path:** Once moved to a `pnpm` + `Turborepo` host with Next.js + Expo, `src/shared/` and `src/domain/*` lift directly into `packages/*` with zero rewrite of business logic.

2. **Dependency Strategy:**
   - Install only what the current phase requires (`zod`, `vitest`, `recharts`, `pdfjs-dist`, etc.) via batched installs.
   - Keep `React 19`, `Vite 8`, `Tailwind CSS v4`, `lucide-react`, and `Express 4` as installed.

3. **Persistence & Auth Strategy:**
   - Enforce permissions and validation at the repository/backend boundary using Zod and explicit user-ID ownership checks.
   - Prepare version-controlled `supabase/migrations/*.sql` covering all tables, foreign keys, indexes, and Row Level Security (RLS) policies.
   - Provide a full local/offline-safe repository implementation so the entire core learning loop works out of the box even before external Supabase credentials are configured.

4. **AI Optionality & Privacy:**
   - All core flows (papers, attempts, scores, mistakes, topic mastery, planner, flashcards, MCQs, analytics, groups) work with zero AI provider configured.
   - AI Marking runs solely through a server-side endpoint (`/api/ai/mark`) using the documented `MarkingRequest` / `MarkingResult` adapter contract, always labels output as an estimate, requires reference material, and handles missing keys or timeouts gracefully.

5. **Sample Data & Copyright Safety:**
   - Never fabricate official Cambridge PDFs, mark schemes, or examiner reports.
   - Default new profiles to clean, realistic empty states.
   - Offer an explicit, reversible **"Load Sample Data"** option containing clearly badged `Sample Data` records across IGCSE subjects so students/reviewers can test the full learning loop immediately without confusing sample content with official Cambridge material.

---

## 2. Existing File Mapping

| Existing File              | Target Role in Architecture                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------ |
| `index.html`               | Web document shell (PaperPilot `<title>`, OpenGraph meta, Inter font setup).                           |
| `metadata.json`            | App descriptor (PaperPilot name/description + server-side capability).                                 |
| `.env.example`             | Environment variable template (updated with Supabase placeholders when introduced).                    |
| `package.json`             | Web app manifest (`paperpilot`); scripts expanded for `test`, `typecheck`, `lint`, and server `start`. |
| `tsconfig.json`            | Strict TypeScript config (`strict: true`, path aliases).                                               |
| `vite.config.ts`           | Vite 8 bundler config (preserved intact).                                                              |
| `src/main.tsx`             | App bootstrap mounting providers, router, and error boundary.                                          |
| `src/index.css`            | Tailwind v4 import + PaperPilot CSS custom properties (dark default + light theme).                    |
| `src/App.tsx`              | Thin root shell wiring navigation and feature views (no inline business logic).                        |
| `public/assets/aistudio/*` | Original uploaded PRD, Architecture, and UI/UX source specifications.                                  |
| `docs/*`                   | Repository audit, implementation plan, and phase notes.                                                |

---

## 3. Phased Delivery Plan

Every phase must leave the application **runnable, type-checked, tested (once Vitest is added in Phase 02), and built cleanly** before stopping for review.

### Phase 01 — Repository Audit & Build Plan _(Complete)_

- **Scope:** Inspect repo, run baseline checks, document gaps/conflicts, clean starter branding (`metadata.json`, `index.html`, `.env.example`, `package.json`), write `docs/REPOSITORY-AUDIT.md` and `docs/IMPLEMENTATION-PLAN.md`.
- **Dependencies:** None.
- **Runnable state:** Baseline empty shell builds and type-checks with exit code 0.

### Phase 02 — Foundations, Design System, Strict TS & App Shell

- **Scope:**
  - Enable strict TypeScript settings in `tsconfig.json`.
  - Install `zod` and `vitest` (test runner).
  - Create `src/design-tokens/` and Tailwind v4 theme variables in `src/index.css` matching `UI-UX-SPEC.md` (Dark Navy `#0B0D10`/`#11151B`/`#1B2230`/`#6C8DFF` + Light mode toggle).
  - Create `src/shared/` core types, constants (mistake categories, detection sources, subjects/qualifications), and Zod schemas with unit tests.
  - Build reusable accessible UI primitives (`Button`, `Input`, `Select`, `Modal`, `Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `Badge`, `Card`).
  - Build responsive app shell: Desktop collapsible sidebar (240px / 72px), mobile bottom navigation (5 tabs with icons + labels), top header bar with quick search and theme toggle, and clean Landing page.
  - Add `supabase/migrations/0001_initial_schema.sql` with all core tables, constraints, indexes, and RLS policies (version-controlled SQL ready for Supabase).
- **Dependencies:** Phase 01.
- **Runnable state:** Complete navigable PaperPilot shell with Landing Page, theme toggle, empty states, and passing unit tests.

### Phase 03 — Authentication, Onboarding & Student Settings

- **Scope:**
  - Authentication flows (Sign up, Login, Password recovery) backed by repository adapter (real Supabase Auth ready when configured; clear local-account adapter for standalone runs — never storing plaintext passwords).
  - 6-step Onboarding wizard (Board → Qualification → Subjects → Syllabus versions → Exam dates → Revision goals) with back navigation and persistence.
  - Dashboard skeleton populated strictly from persisted student subjects, exam dates, and attempts (plus optional, clearly-labelled Sample Data loader toggle).
  - Settings screen (Profile, Subjects, Syllabus preferences, Exam dates, Appearance, Privacy, Data export/reset, Account deletion).
- **Dependencies:** Phase 02.
- **Runnable state:** Users can register/sign in, complete onboarding, adjust settings, and land on an accurate Dashboard.

### Phase 04 — Paper Library, PDF Viewer & Exam Simulator (Core Attempt Flow)

- **Scope:**
  - Install `pdfjs-dist` for client-side PDF rendering.
  - Paper Library with search, filters (subject, year, session, variant, component, type), bookmarks, collections, authorised external link handling, and **private student-owned PDF import** (stored safely with MIME/size validation; no fabricated official PDFs).
  - Focused PDF Viewer (page navigation, zoom, fullscreen, mobile-compact controls, resource metadata).
  - Exam Simulator: distraction-free workspace, visible timer, question navigator, answer editor, review flags, autosave (crash/refresh safe), intentional submit confirmation modal.
  - Attempt Review & manual score recording (`scores` table model).
- **Dependencies:** Phase 03.
- **Runnable state:** Full end-to-end flow from selecting/importing a paper → completing a timed attempt → submitting → recording a manual score.

### Phase 05 — Mistake Intelligence Engine, Syllabus & Topic Mastery _(Core Differentiator)_

- **Scope:**
  - Implement pure deterministic `src/domain/mistake-engine/`: mistake categorization (8 PRD categories), explicit distinction of `detection_source` (`student_reported`, `deterministic_check`, `ai_suggested`), recurring-weakness clustering (never flagging a single mistake as topic failure), review state workflow (`open` → `reviewed` → `resolved`), and **justified revision recommendations**.
  - Implement `src/domain/revision-engine/` multi-signal Topic Mastery calculation (accuracy, attempts, recurring mistakes, confidence, recency — never a single completion %).
  - Mistake Intelligence screen (overview, weak topics with reasoning, filterable mistake history, add/edit/review/resolve flows, "Create flashcard from mistake").
  - Syllabus & Topic Mastery screen (subject selector, topic hierarchy, subtopics, confidence ratings, linked mistakes & attempts, revision actions).
  - Comprehensive unit tests for mistake engine and mastery scoring.
- **Dependencies:** Phase 04.
- **Runnable state:** Core PaperPilot loop complete (`Find → Attempt → Score → Record Mistakes → Topic Link → Justified Revision Action`).

### Phase 06 — Optional Server-Side AI Marking Assistant

- **Scope:**
  - Add `server.ts` Express entry point mounting `vite.middlewares` in dev and exposing `POST /api/ai/mark` + `GET /api/ai/status` (using `@google/genai` strictly server-side with `GEMINI_API_KEY`).
  - Update `package.json` scripts (`"dev": "tsx server.ts"`, `"start": "node server.ts"` / built bundle).
  - Implement `src/domain/ai/` adapter contract (`MarkingRequest` / `MarkingResult`), strict Zod output validation, timeout handling, and graceful degradation when API key is missing or reference material is omitted.
  - AI Marking UI with mandatory disclaimer (_"AI-generated feedback is an estimate, not official Cambridge marking."_), reference-material requirement enforcement, saved feedback history, and "Add missing points to Mistake Intelligence" action.
- **Dependencies:** Phase 05.
- **Runnable state:** AI Marking works when `GEMINI_API_KEY` is configured and degrades cleanly with manual marking guidance when unconfigured.

### Phase 07 — Revision Planner, Flashcards (Spaced Repetition), MCQs & Analytics

- **Scope:**
  - Install `recharts`.
  - Smart Revision Planner (calendar view, today's/upcoming sessions, exam-proximity & weakness prioritisation, reschedule missed sessions, completion tracking).
  - Flashcards & SM-2 Spaced Repetition decks (create from mistakes, flip interaction respecting reduced motion, confidence ratings, daily review goal).
  - MCQ Practice module (original/sample-labelled questions only, subject/topic filters, timed quiz, explanations, retry missed).
  - Examiner Insights (command words, answer-structure guides — original content, no Cambridge affiliation claims).
  - Performance Analytics (subject scores, topic accuracy, mistake categories, time trends, revision consistency — zero unsupported grade predictions).
- **Dependencies:** Phase 05.
- **Runnable state:** Complete study, review, and evidence-based analytics experience.

### Phase 08 — Private Study Groups, Safety Controls & Offline Readiness

- **Scope:**
  - Private-by-default Study Groups (invite codes, roles, shared goals, scheduled sessions, announcements, shared flashcard decks).
  - Safety controls: membership management, report/block flows, moderation queue status, no public student directory, no open direct messaging.
  - Offline queue foundation (pending-operation queue, sync status indicator inside Settings/Sync only when relevant, safe conflict handling without silent overwrites).
  - Final accessibility audit, responsive polish (mobile/tablet/desktop), full test suite, typecheck, and production build verification.
- **Dependencies:** Phase 07.
- **Runnable state:** Full production-minded web application verified across tests, lint, type checks, and production build.

### Phase 09 — Cross-Platform Extraction (Outside Single-App Runtime)

- **Scope:** Extract `src/shared/` and `src/domain/*` into `packages/*` inside a `pnpm` + `Turborepo` monorepo alongside a `React Native + Expo` mobile app and hosted Supabase project deployment.
- **Dependencies:** Phase 08.

---

## 4. Phase Gate Checklist (Applies to Every Phase)

1. Inspect existing code and schemas before editing.
2. Implement only the requested phase and required dependencies.
3. Add or update unit/integration tests for domain logic, validation, and permissions.
4. Run type-check/lint, tests, and production build; record actual results.
5. Update documentation and `.env.example` when needed.
6. Ensure zero template/AI-platform branding strings appear in application code.
7. Report changes, migrations, command results, limitations, and next ready phase — then stop.
