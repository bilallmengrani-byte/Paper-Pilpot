# PaperPilot

**Prepare smarter. Understand better. Perform confidently.**

PaperPilot is a free exam-preparation platform for Cambridge IGCSE and O-Level students. It connects paper organisation, exam practice, score tracking, Mistake Intelligence, syllabus mastery, and revision planning into one workflow. Core workflows do not require an AI provider.

## Repository Structure

```text
/
├── apps/
│   └── mobile/                  # Standalone Expo / React Native mobile app with Firebase Auth persistence
├── packages/
│   ├── design-tokens/           # Shared colour, typography, spacing, and layout tokens
│   └── shared/                  # Shared constants, database types, and Zod schemas
├── src/                         # Web application (React 19 + Vite 8 + Tailwind CSS v4 + Firebase)
│   ├── components/              # Reusable UI primitives and responsive layout shell
│   ├── config/                  # Centralised route & navigation definitions
│   ├── features/                # Feature views (auth, profile, shell routes)
│   ├── lib/                     # Firebase SDK, auth provider, profile service, router, theme
│   ├── App.tsx                  # Protected workspace router
│   ├── index.css                # Tailwind v4 + PaperPilot CSS custom properties
│   └── main.tsx                 # Browser bootstrap entrypoint
├── docs/                        # Audit, implementation plan, and Firestore security spec
├── firebase-applet-config.json  # Provisioned Firebase Web config & Firestore database ID
├── firebase-blueprint.json      # Firestore entity & collection blueprint (IR)
├── firestore.rules              # Hardened zero-trust Firestore security rules
├── eslint.config.mjs            # ESLint security rules config for firestore.rules
├── .env.example                 # Web/server environment variable template
├── tsconfig.base.json           # Shared strict TypeScript settings
├── tsconfig.json                # Web + shared packages TypeScript config
└── vitest.config.ts             # Unit test runner configuration
```

## Prerequisites

- **Node.js** `>= 22`
- **npm** `>= 10` (or **Bun** `>= 1.4`)
- For mobile development: Expo Go or Android/iOS simulator tooling

## Environment & Firebase Setup

Copy template files and fill in only needed variables (never commit real secrets):

```bash
cp .env.example .env
cp apps/mobile/.env.example apps/mobile/.env
```

- **Web Firebase configuration:** Loaded from `firebase-applet-config.json` and validated at startup (`src/lib/firebase.ts`).
- **Mobile Firebase configuration:** Set `EXPO_PUBLIC_FIREBASE_*` keys in `apps/mobile/.env`; validated at startup (`apps/mobile/src/lib/env.ts`).
- **Database schema & security rules:** PaperPilot uses Firebase Firestore rather than PostgreSQL SQL migrations. Collection definitions live in `firebase-blueprint.json`, TypeScript types in `packages/shared/src/database.types.ts`, and access-control rules in `firestore.rules`.
- **Authentication providers:** Google Sign-In is enabled by default. To enable Email/Password sign-up, sign-in, and password recovery, open **Firebase Console → Authentication → Sign-in method** and enable **Email/Password**.

## Common Commands (Web & Shared Packages)

| Command                | Purpose                                                         |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev`          | Start the web dev server on `http://localhost:3000`             |
| `npm run build`        | Build the production web bundle into `dist/`                    |
| `npm run preview`      | Preview the production build locally                            |
| `npm run typecheck`    | Run strict TypeScript checking (`tsc --noEmit`)                 |
| `npm run lint`         | Run `oxlint`, `eslint` on `firestore.rules`, and `tsc --noEmit` |
| `npm test`             | Run unit and security-invariant tests with Vitest               |
| `npm run format`       | Format source and docs with Prettier                            |
| `npm run format:check` | Check formatting without modifying files                        |

## Mobile Shell (`apps/mobile`)

```bash
cd apps/mobile
npm install
npx expo start
```

## Copyright & Privacy Notice

- PaperPilot is an independent project and is not affiliated with or endorsed by Cambridge Assessment International Education. Do not commit copyrighted examination papers, mark schemes, or examiner reports.
- Student profiles store only minimal non-sensitive academic preferences (`displayName`, `board`, `qualification`, `timezone`, `dailyGoalMinutes`) and never store passwords, dates of birth, or exact locations.
