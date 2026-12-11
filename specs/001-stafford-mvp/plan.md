# Implementation Plan: STAFFORD MVP

**Branch**: `001-stafford-mvp` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)  
**Constitution**: [constitution.md](../../.specify/memory/constitution.md) (`v1.0.0`)

---

## Summary

Membangun **STAFFORD** (*Single Token Access For Fleet Operations & Role Directory*) sebagai portal **Unified SSO, Central IdP, Canonical RBAC Role Directory, dan Fleet App Launcher** pada port `3002` untuk ekosistem **PT Global Service Indonesia (GSI)**, dengan:
1. **Hybrid PostgreSQL 18 (`stafford_sso`)**: Prisma ORM (`prisma migrate deploy`) untuk skema relasional (`User`, `UserRoleMapping`, `SsoTokenNonce`, `ActiveSession`, `OutboxEvent`, `AuditEvent`, `OtpChallenge`) + `pg.Pool` parameterized queries (`$1`, `$2`) untuk analitik sesi, log audit cepat, dan transaksi atomik `BEGIN`/`COMMIT`.
2. **Defense-in-Depth Identity Security**: Dual-hash `scryptSync` + `bcryptjs`, `HMAC-SHA256` / `jose` (key $\ge 64$ chars fail-fast di produksi), `jti` blocklist + `pwdSig`, `guard.ts` dengan cek `isActive` & cache peran 15 detik, CSRF `Origin` vs `Host`, CSP/Security Headers, sliding-window rate limiter (`HTTP 429`), dan `npm run prod:harden-users`.
3. **Bi-Mode Hexagonal Architecture**: Pemisahan domain inti dari `LocalStorageAdapter`/`SharePointStorageAdapter` dan `OutboxWorkerService` untuk fan-out `stafford.identity.synced` & `user.session.revoked` ke **RAHMA**, **PRESTON**, dan **DERBY**.
4. **Design System RAHMA (Revisi)**: Wordmark **`Stafford`**, aksen **Royal Indigo (`#4338CA`)**, Light Mode Alabaster (`#F3F4F4`) & Night-Comfort Dark Mode, `Figtree` & `IBM Plex Mono`, 3 simulasi interaktif di `/`, WCAG Draggable HEX Picker, `Ctrl+K` / `Alt+G`, Role Context Strip, `?reset=1` Quick Tutorial, cetak `@media print` Mode Polosan + A4 Landscape, serta `docs-manual/generate-pdf.js`.
5. **Phased Rollout (`STAFFORD_ROLLOUT_PHASE=1|2|3`) & 3-Tier Vitest Suite**: Unit, PostgreSQL integration, dan stress test **10.000 validasi token SSO**.

---

## Technical Context

- **Language / Runtime**: Next.js 16 (App Router, bebas experimental warning pada `next start`), React 19, Strict TypeScript (`npm run typecheck`), Node.js 22 LTS+.
- **Validation & Security**: Zod, `jose`, `node:crypto` (`HMAC-SHA256`, `scryptSync`, `timingSafeEqual`), `bcryptjs`.
- **Database**: PostgreSQL 18 (`stafford_sso`) via Prisma ORM + `pg.Pool`.
- **Styling**: Tailwind CSS v4 (Design System RAHMA Revisi, Royal Indigo `#4338CA`, Alabaster `#F3F4F4`).
- **Testing**: Vitest 3-tier (`tests/unit/`, `tests/integration/`, `tests/stress/`).

---

## Constitution Check

1. **I. Stack & Runtime Baseline**: PASS — Next.js 16 App Router, React 19, Strict TypeScript, Zod, Tailwind v4, Node 22 LTS+.
2. **II. Hybrid Database (`stafford_sso`)**: PASS — Prisma ORM untuk migrasi & CRUD + `pg.Pool` parameterized `$1/$2` untuk analitik sesi, audit cepat, dan transaksi atomik.
3. **III. Bi-Mode Hexagonal Architecture**: PASS — `StorageAdapter` (`LocalStorageAdapter` / `SharePointStorageAdapter`) dan `OutboxWorkerService` terpisah dari route handler.
4. **IV. Defense-in-Depth Identity Security**: PASS — Dual-hash, fail-fast key $\ge 64$ chars, `HttpOnly`+`SameSite=Lax`+`Secure`, `jti`+`pwdSig`, `guard.ts` 15s cache, CSRF, CSP, rate limit `429`, `prod:harden-users`.
5. **V. UI/UX & Print Standard**: PASS — `Figtree` & `IBM Plex Mono`, `#4338CA` + `#F3F4F4`, Dark Mode, 3 simulasi `/`, WCAG HEX Picker, `Ctrl+K`, `?reset=1`, A4 Landscape + Mode Polosan, `docs-manual/generate-pdf.js`.
6. **VI. Quality Gates & Phased Rollout**: PASS — `STAFFORD_ROLLOUT_PHASE=1|2|3` + 3-tier Vitest (`unit`, `integration`, `10k token stress`).

---

## Project Structure

```text
E:\Kodingan\stafford-sso\
├── prisma/
│   ├── schema.prisma                    # User, UserRoleMapping, SsoTokenNonce, ActiveSession, OutboxEvent, AuditEvent, OtpChallenge
│   └── seed.ts                          # Seed 6 canonical roles + fleet mappings
├── src/
│   ├── lib/
│   │   ├── env.ts                       # Fail-fast secrets (>=64 chars in prod) & STAFFORD_ROLLOUT_PHASE=1|2|3
│   │   ├── pg.ts                        # pg.Pool parameterized query & BEGIN/COMMIT helper
│   │   ├── prisma.ts                    # PrismaClient singleton
│   │   ├── canonical-rbac.ts            # 6 CanonicalRole <-> RAHMA/PRESTON/DERBY matrix
│   │   ├── security.ts                  # Dual-hash (scryptSync + bcryptjs), pwdSig, CSRF, rate limiter, timingSafeEqual
│   │   ├── guard.ts                     # HttpOnly session JWT, jti blocklist, isActive + 15s role cache
│   │   ├── bridge.ts                    # HMAC-SHA256 SSO authorize/exchange (60s TTL) & Fleet webhook signing
│   │   └── wcag.ts                      # HEX contrast calculator for Role Badges
│   ├── adapters/
│   │   ├── storage.ts                   # StorageAdapter (LocalStorageAdapter & SharePointStorageAdapter)
│   │   └── outbox-worker.ts             # OutboxWorkerService fan-out ke RAHMA, PRESTON, DERBY
│   ├── services/
│   │   ├── auth-service.ts              # Login, OTP 6-digit, password change, active session tracking
│   │   ├── directory-service.ts         # Canonical RBAC directory + atomic Outbox + AuditEvent
│   │   ├── fleet-manifest-service.ts    # Live /api/health probe & 10s cached manifest
│   │   └── session-analytics-service.ts # pg.Pool session analytics & audit report queries
│   ├── components/
│   │   ├── StaffordShell.tsx            # Sidebar/topbar, Role Context Strip, Ctrl+K, Alt+G, Light/Dark
│   │   ├── LandingSimulations.tsx       # 3 interactive simulations on / (SSO 60s, RBAC Matrix, Global Logout)
│   │   ├── HexRolePicker.tsx            # Draggable WCAG HEX Picker for Role Badges
│   │   └── QuickTutorial.tsx            # ?reset=1 interactive onboarding tour
│   └── app/
│       ├── page.tsx                     # Interactive Landing Page (/)
│       ├── login/page.tsx               # Central Login & OTP Self-Service (/login)
│       ├── launcher/page.tsx            # GSI Fleet Launcher & Health Telemetry (/launcher)
│       ├── directory/page.tsx           # Canonical RBAC Role Directory (/directory)
│       ├── security/page.tsx            # Active Sessions, Remote Revoke & A4 Audit Print (/security)
│       └── api/
│           ├── health/route.ts
│           ├── auth/ (login, logout, otp/request, otp/verify)
│           ├── sso/ (authorize, exchange)
│           └── v1/ (fleet/manifest, directory/users, security/sessions, admin/outbox/process)
├── scripts/
│   └── harden-users.ts                  # npm run prod:harden-users
├── docs-manual/
│   └── generate-pdf.js                  # Automated PDF manual generator
└── tests/
    ├── unit/                            # Dual-hash, RBAC matrix, WCAG HEX, HMAC-SHA256
    ├── integration/                     # PostgreSQL jti anti-replay, pwdSig, 403 RBAC, Outbox TX
    └── stress/                          # 10,000 SSO token validation benchmark
```

---

## Phased Implementation Roadmap

1. **Phase 1 (`STAFFORD_ROLLOUT_PHASE >= 1`)**: Foundation (`env.ts`, `pg.ts`, `prisma/schema.prisma`, `canonical-rbac.ts`, `security.ts` dual-hash, `guard.ts`), Central Login (`/login`), Canonical Role Directory (`/directory`), Fleet Launcher + `/api/v1/fleet/manifest` (`/launcher`), Interactive Landing (`/`), `Ctrl+K`, Light/Dark Mode.
2. **Phase 2 (`STAFFORD_ROLLOUT_PHASE >= 2`)**: `GET /api/sso/authorize` & `POST /api/sso/exchange` (60s TTL + `SsoTokenNonce`), `OutboxWorkerService` fan-out (`stafford.identity.synced`) ke RAHMA/PRESTON/DERBY, Draggable WCAG HEX Role Badges.
3. **Phase 3 (`STAFFORD_ROLLOUT_PHASE >= 3`)**: Global Single Logout (`?global=1`), `/security` Remote Device Session Revoke, OTP 6-digit self-service reset, `StorageAdapter` audit export, A4 Landscape + Mode Polosan print, `docs-manual/generate-pdf.js`, & 3-tier Vitest suite (termasuk 10.000 token stress benchmark).
