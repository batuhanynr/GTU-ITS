# GTU-ITS — Architecture Refactor Plan

Agreed direction for reorganizing the codebase. This is a **behavior-preserving**
refactor plus a separate, explicitly-scoped security track. We do not change the
current logic during the reorg; we only reorganize, remove dead code, and migrate
tooling. Behavior-changing security work is a separate track with its own milestones.

## Why
Five review/research passes found: working app, but structural debt — no service
layer (logic in controllers), authorization queried 2-3× per request across 3
paths, ~2,100 lines of Chair/Member duplication (some Member copies are degraded),
no route guards, token in localStorage, no helmet/CORS-allowlist/login rate-limit,
a partial unique index that is invisible in schema.prisma (migration-drift risk),
and assorted dead code.

## Locked decisions
- **TypeScript**: adopt **incrementally** (`allowJs`, new files `.ts`, leaf→root). Pays
  off because our real bugs were type-shaped (seed key change, wrong-internship
  grading, optimistic-lock fields) and Prisma is built for TS.
- **Backend architecture**: stay on **Express 5** (no NestJS). Feature-based modules +
  **service layer** + **hexagonal-lite** (ports only for real seams) + **Prisma-direct**
  + **zod** validation + **typed errors + central error middleware** + **centralized
  deny-by-default authorization** (load user once).
- **Hexagonal-lite rule**: add a port (TS interface) only when there is a second real
  implementation OR a test fake we actually need — e.g. `Mailer`, `FileStore`
  (DB bytes now → object storage later), `Clock`, maybe `PdfParser`. **No** domain-
  entity/ORM mapping, **no** blanket repositories, **no** CQRS/DDD.
- **Frontend architecture**: **CRA → Vite** (+ Vitest), **TanStack Query** for server
  state, **`<ProtectedRoute requiredRole>`**, collapse Chair/Member into **one component
  + hooks + roleConfig**, **react-hook-form + zod**, **react-i18next**, single axios
  instance + **401 refresh interceptor**, incremental TypeScript.
- **Security**: do **A + B, with A prioritized**; B only if time permits.
- **CRA→Vite timing**: after the reorg + Chair/Member merge, before TanStack Query.

## SOLID — how we apply it
- **S**: controllers = HTTP only; services = business rules; docx builder and PDF
  parser in their own modules. One reason to change per unit.
- **O**: config objects (like `ELIGIBILITY_CONFIG`) + a policy module + enums/const,
  so new rules/roles don't edit handlers.
- **L**: ports with swappable real/fake adapters (Mailer, FileStore, Clock).
- **I**: small focused interfaces; split "authorize" from "write HTTP response"
  (fixes the fake-`res` smell); services take plain args, not `req`/`res`.
- **D**: services depend on injected abstractions wired at a **composition root**
  (`app.ts`); optional `awilix` later.

## Target backend layout
```
backend/src/
  modules/{auth,internships,grading,reports,departments,curriculum}/
    *.routes.ts · *.controller.ts · *.service.ts · *.schema.ts (zod)
  shared/
    errors/ (AppError hierarchy + errorMiddleware)
    auth/   (authenticate · authorize(policy) · loadUser)
    ports/  (Mailer, FileStore, Clock interfaces)
    adapters/ (NodemailerMailer, PrismaFileStore, SystemClock)
    db/ (prisma client) · config/ (zod env validation) · constants.ts
  app.ts (express factory + composition root) · server.ts (bootstrap)
```

## Security — two groups
**A (low-risk quick wins, prioritized):** helmet; CORS allowlist (wire `CLIENT_URL`);
express-rate-limit on login + reset-request; startup env validation (zod, fail fast on
missing/weak `JWT_SECRET`); stop leaking `error.message`; Dependabot + `npm audit` +
`npm ci`; bcrypt 10→12 (rehash on login); magic-byte PDF check on all upload routes;
CI guard that the active-internship partial index exists.

**B (behavior-changing, own milestones, time permitting):** JWT out of localStorage →
httpOnly+Secure+SameSite cookie + short access + rotating refresh + revocation + CSRF;
argon2id; append-only AuditLog (grades, reports, role/account changes, PII access);
non-enumerating `forgotPassword`; enforce `requiresPasswordChange` server-side;
centralized CASL/policy authz; pdf-parse isolation/timeout + optional ClamAV.

## Milestones (each: tests green → commit → continue)
0. **Dead-code cleanup** (behavior-preserving deletions).
1. **Backend reorg**: TS setup + feature modules + service layer + centralized authz +
   typed errors + zod DTOs + constants + DB indexes + comment/guard the partial index.
2. **Frontend reorg**: collapse Chair/Member duplication + `<ProtectedRoute>` + single
   axios/401 interceptor + config module.
3. **Tooling**: CRA→Vite + Vitest; then TanStack Query; then incremental TS (frontend).
4. **Security A** (quick wins), then **Security B** (if time).

## Working rules
- Behavior must not change during Ray A (reorg); Ray B (security) changes behavior and
  gets its own milestones with updated tests.
- Commit at big milestones only, after tests pass (unit + integration + frontend +
  build); keep the CI green (branch must be up to date, checks pass).
- Keep commit message style; **never add AI/Claude/Codex as a co-author**.
- When all milestones are done: run locally, verify end-to-end, then merge.

## Open product question
- #78: the commission report currently includes ungraded internships; decide whether it
  should filter them out by default.
