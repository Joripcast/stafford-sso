<!--
Sync Impact Report
- Version change: template -> 1.0.0
- Modified principles:
  - [PRINCIPLE_1_NAME] -> I. Stack & Runtime Baseline
  - [PRINCIPLE_2_NAME] -> II. Hybrid Database Architecture (PostgreSQL 18 — stafford_sso)
  - [PRINCIPLE_3_NAME] -> III. Bi-Mode Hexagonal Architecture
  - [PRINCIPLE_4_NAME] -> IV. Defense-in-Depth Identity Security (NON-NEGOTIABLE)
  - [PRINCIPLE_5_NAME] -> V. UI/UX & Print Standard (Design System RAHMA Revisi)
  - Added: VI. Quality Gates, Phased Rollout & 3-Tier Testing
- Added sections:
  - Technology Stack & Architectural Constraints
  - Development Workflow & Quality Gates
- Removed sections: None
- Follow-up TODOs: None
-->

# STAFFORD Constitution — PT Global Service Indonesia (GSI) Golden Standard

**Project**: STAFFORD (*Single Token Access For Fleet Operations & Role Directory*)
**Organization**: PT Global Service Indonesia (GSI — Digital Solution / Human Capital / CPMD)

## Core Principles

### I. Stack & Runtime Baseline
STAFFORD MUST run on **Next.js 16 (App Router)** free of experimental warnings on `next start`, **React 19**, **Strict TypeScript** (`npm run typecheck` with zero errors), **Zod** for runtime schema validation, **Tailwind CSS v4**, and **Node.js 22 LTS+**. All API route handlers MUST use standardized JSON envelopes and strict input validation before touching business logic or database layers.

### II. Hybrid Database Architecture (PostgreSQL 18 — `stafford_sso`)
STAFFORD MUST use **PostgreSQL 18** (`stafford_sso`) with a hybrid data access pattern:
- **Prisma ORM** (`prisma migrate deploy` in production) MUST manage relational schemas, migrations, and standard CRUD operations.
- **`pg.Pool` parameterized queries (`$1`, `$2`, ...)** MUST be used for high-throughput session analytics, rapid audit log ingestion, and atomic `BEGIN`/`COMMIT` transactions where raw SQL performance and explicit transaction control are required.
String interpolation inside SQL queries is strictly prohibited.

### III. Bi-Mode Hexagonal Architecture
Core authentication, canonical RBAC resolution, and session-lifecycle domain logic MUST remain decoupled from external delivery and storage mechanisms behind explicit adapter interfaces:
- **Storage Adapters**: `LocalStorageAdapter` and `SharePointStorageAdapter` for exporting audit and directory reports.
- **Outbox & Sync Adapters**: `OutboxWorkerService` for reliable, idempotent fan-out of identity and session events (`user.identity.synced`, `user.session.revoked`) to **RAHMA**, **PRESTON**, and **DERBY**.

### IV. Defense-in-Depth Identity Security (NON-NEGOTIABLE)
Identity and session security MUST enforce layered server-side controls:
- **Signed Sessions & Fail-Fast Secrets**: Centralized `HttpOnly`, `SameSite=Lax`, `Secure` (automatic on HTTPS/production) cookies signed with `HMAC-SHA256` / `jose` using cryptographic keys of at least **64 characters**, failing fast at production startup if missing or weak.
- **Instant Revocation & Dual-Hash Verification**: Immediate session revocation via `jti` blocklist and `pwdSig` password fingerprint, alongside automatic dual-hash verification (`scryptSync` and `bcryptjs`) during login and cross-app identity sync.
- **Runtime Guard & Boundary Controls**: `guard.ts` MUST verify `isActive` status and synchronize user roles with a **15-second cache**, paired with CSRF `Origin` vs `Host` verification, strict HTTP Security Headers / CSP, sliding-window rate limiting returning `HTTP 429`, automatic lockdown of dev/demo helpers when `NODE_ENV=production`, and the `npm run prod:harden-users` CLI.

### V. UI/UX & Print Standard (`Design System RAHMA Revisi`)
All STAFFORD interfaces MUST adhere to **Design System RAHMA (Revisi)**:
- **Typography & Palette**: `Figtree` for UI copy and `IBM Plex Mono` for codes/tokens/shortcuts, anchored by **Royal Indigo (`#4338CA`)** over **Light Mode (Alabaster `#F3F4F4`)** and **Night-Comfort Dark Mode**, with a **WCAG-compliant HEX Picker** for directory/role badges.
- **Ergonomics & Onboarding**: Interactive simulations on `/`, **Role Context Strip**, `Ctrl+K` / `⌘K` **Command Palette**, and `?reset=1` **First-Time Interactive Quick Tutorial**.
- **Print & Documentation**: `@media print` **Mode Polosan** (ink-saving) + **A4 Landscape** report formatting, plus an automated PDF manual pipeline via `docs-manual/generate-pdf.js`.

### VI. Quality Gates, Phased Rollout & 3-Tier Testing
Feature availability MUST be governed non-destructively via `STAFFORD_ROLLOUT_PHASE=1|2|3`. Every release MUST pass a mandatory **3-tier Vitest suite**:
1. **Unit tests**: Dual-hash verification, canonical RBAC mapping, token signing/TTL, WCAG contrast, and validators.
2. **PostgreSQL integration tests**: Prisma + `pg.Pool` transactions, `guard.ts` revocation/sync, outbox idempotency, and API RBAC enforcement.
3. **Stress test**: **10,000 token validations** within target latency budget.

## Technology Stack & Architectural Constraints

- **Application Runtime**: Next.js 16 App Router, React 19, TypeScript (strict), Node.js 22 LTS+.
- **Database**: PostgreSQL 18 (`stafford_sso`), Prisma ORM (`prisma migrate deploy`), `pg.Pool` parameterized queries.
- **Validation & Security**: Zod, `jose` / `node:crypto` (`HMAC-SHA256`, `scryptSync`), `bcryptjs`, `npm run prod:harden-users`.
- **Styling & Docs**: Tailwind CSS v4, Design System RAHMA (Revisi) with Royal Indigo (`#4338CA`) + Alabaster (`#F3F4F4`), `docs-manual/generate-pdf.js`.

## Development Workflow & Quality Gates

- All feature specifications (`/speckit-specify`), implementation plans (`/speckit-plan`), task breakdowns (`/speckit-tasks`), and code reviews MUST explicitly verify compliance with Principles I–VI.
- Pull requests MUST pass `npm run typecheck`, all 3 Vitest tiers (`unit`, `integration`, `stress`), and `next build` without experimental warnings.
- Non-compliance with Principle IV (Identity Security) or Principle II (parameterized SQL) is an automatic merge blocker.

## Governance

- This Constitution supersedes ad-hoc implementation choices across all STAFFORD specifications, plans, and reviews.
- Amendments require documented rationale, compatibility assessment with the GSI Fleet Triad (**RAHMA**, **PRESTON**, **DERBY**), and a semantic version increment (`MAJOR.MINOR.PATCH`).
- Runtime development guidance and backlog tracking MUST stay aligned with this Constitution.

**Version**: 1.0.0 | **Ratified**: 2026-12-10 | **Last Amended**: 2026-12-10
