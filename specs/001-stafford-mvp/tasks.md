---

description: "Ordered implementation tasks for STAFFORD MVP aligned with STAFFORD_ROLLOUT_PHASE=1|2|3"
---

# Tasks: STAFFORD MVP (`001-stafford-mvp`)

**Input**: Design documents from `/specs/001-stafford-mvp/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/sso-and-manifest.md`, `quickstart.md`, `../../.specify/memory/constitution.md`

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Dapat dijalankan paralel (file berbeda, tanpa dependensi tugas yang belum selesai)
- **[Story]**: Pemetaan ke User Story di `spec.md` (`[US1]` Central Login & Dual-Hash/OTP, `[US2]` SSO Handoff & Global SLO, `[US3]` Canonical RBAC Directory, `[US4]` Outbox Fan-Out, `[US5]` Fleet Launcher & Manifest, `[US6]` Active Sessions, Audit & Print)

---

## Setup & Foundational Infrastructure (Shared Blocking Prerequisites)

**Purpose**: Inisialisasi proyek Next.js 16 (App Router, React 19, Strict TypeScript, Tailwind CSS v4), konfigurasi hybrid PostgreSQL 18 (`stafford_sso`), keamanan inti, dan seed awal.

- [x] T001 Initialize Next.js 16 + React 19 + Strict TypeScript + Tailwind CSS v4 + Zod + `jose` + `bcryptjs` + `pg` + `@prisma/client` + `lucide-react` + `vitest` in `E:\Kodingan\stafford-sso\package.json`, `E:\Kodingan\stafford-sso\tsconfig.json`, and `E:\Kodingan\stafford-sso\next.config.ts` (including HTTP Security Headers/CSP & `poweredByHeader: false`)
- [x] T002 [P] Create `.env.example` with `DATABASE_URL` (`stafford_sso`), `STAFFORD_SESSION_SECRET` (>=64 chars), `GSI_BRIDGE_SECRET`, `STAFFORD_ROLLOUT_PHASE=3`, and `STAFFORD_BASE_URL` / `RAHMA_BASE_URL` / `PRESTON_BASE_URL` / `DERBY_BASE_URL` in `E:\Kodingan\stafford-sso\.env.example`
- [x] T003 [P] Implement fail-fast environment validator (`STAFFORD_SESSION_SECRET >= 64` chars in production, `getStaffordRolloutPhase()`, `isPhaseEnabled(phase)`) in `E:\Kodingan\stafford-sso\src\lib\env.ts`
- [x] T004 [P] Implement `PrismaClient` singleton and parameterized `pg.Pool` (`$1`, `$2`, `withTransaction` `BEGIN`/`COMMIT`/`ROLLBACK`) in `E:\Kodingan\stafford-sso\src\lib\prisma.ts` and `E:\Kodingan\stafford-sso\src\lib\pg.ts`
- [x] T005 [P] Implement 6-role Canonical RBAC matrix (`CanonicalRole` + `DivisionCode` <-> RAHMA/PRESTON/DERBY native roles) and WCAG HEX contrast calculator in `E:\Kodingan\stafford-sso\src\lib\canonical-rbac.ts` and `E:\Kodingan\stafford-sso\src\lib\wcag.ts`
- [x] T006 [P] Implement dual-hash `verifyPassword` (`scryptSync` + `bcryptjs`), `hashPassword`, `computePwdSig`, CSRF `Origin` vs `Host` guard, `timingSafeCompare`, and sliding-window rate limiter (`HTTP 429`) in `E:\Kodingan\stafford-sso\src\lib\security.ts`
- [x] T007 Implement `guard.ts` (`HttpOnly` + `SameSite=Lax` + `Secure` cookie JWT via `jose`, `RevokedToken.jti` blocklist, `User.isActive`, `User.pwdSig`, `User.minTokenIat`, and 15-second role sync cache) in `E:\Kodingan\stafford-sso\src\lib\guard.ts` (depends on T003, T004, T006)
- [x] T008 Run Prisma migration (`prisma migrate dev` / `prisma db push`) for `User`, `UserRoleMapping`, `SsoTokenNonce`, `ActiveSession`, `OutboxEvent`, `AuditEvent`, `OtpChallenge` and create idempotent seed (blocked in `NODE_ENV=production` unless `ALLOW_DEV_SEED=true`) in `E:\Kodingan\stafford-sso\prisma\seed.ts` (depends on T004, T006)
- [x] T009 [P] Create `GET /api/health` checking PostgreSQL `stafford_sso` and `StorageAdapter` in `E:\Kodingan\stafford-sso\src\app\api\health\route.ts`

**Checkpoint**: Fondasi hybrid DB, security guards, dual-hash, dan RBAC kanonik siap.

---

## Phase 1 (`STAFFORD_ROLLOUT_PHASE >= 1`): Central Login, Canonical Directory, Fleet Launcher & Design System

**Goal**: Portal identitas inti dengan login dual-hash, direktori peran RBAC, Fleet Launcher + live healthcheck, landing page 3 simulasi, Command Palette `Ctrl+K`, dan Light/Night-Comfort Dark Mode.

**Independent Test**: Login menggunakan hash `scrypt` maupun `bcrypt`, kelola peran di `/directory` (dengan penegakan `403` untuk non-admin), dan uji `/launcher` + `/api/v1/fleet/manifest`.

- [x] T010 [US1] Implement `AuthService` (dual-hash login, `ActiveSession.jti` creation, `AuditEvent` logging) and `POST /api/auth/login` + `POST /api/auth/logout` (local revoke) in `E:\Kodingan\stafford-sso\src\services\auth-service.ts`, `E:\Kodingan\stafford-sso\src\app\api\auth\login\route.ts`, and `E:\Kodingan\stafford-sso\src\app\api\auth\logout\route.ts` (depends on T006, T007)
- [x] T011 [US3] Implement `DirectoryService` (list users, update `User.canonicalRole`, `User.divisionCode`, `User.isActive`, `UserRoleMapping` upsert, hierarchy `403` check, atomic `AuditEvent`) and `GET / POST / PATCH` endpoints in `E:\Kodingan\stafford-sso\src\services\directory-service.ts`, `E:\Kodingan\stafford-sso\src\app\api\v1\directory\users\route.ts`, and `E:\Kodingan\stafford-sso\src\app\api\v1\directory\users\[id]\route.ts` (depends on T005, T007)
- [x] T012 [US5] Implement `FleetManifestService` (parallel `/api/health` probe for RAHMA, PRESTON, DERBY with latency `ms` & 10s memory cache) and `GET /api/v1/fleet/manifest` in `E:\Kodingan\stafford-sso\src\services\fleet-manifest-service.ts` and `E:\Kodingan\stafford-sso\src\app\api\v1\fleet\manifest\route.ts` (depends on T005, T007)
- [x] T013 [P] [US5] Configure Design System RAHMA Revisi tokens (Royal Indigo `#4338CA`, Alabaster `#F3F4F4`, Night-Comfort Dark Mode, `Figtree` & `IBM Plex Mono`, `@media print` Mode Polosan & A4 Landscape) in `E:\Kodingan\stafford-sso\src\app\globals.css` and `E:\Kodingan\stafford-sso\src\app\layout.tsx`
- [x] T014 [US5] Build `StaffordShell` (`Stafford` wordmark, Role Context Strip, `Ctrl+K` / `⌘K` Command Palette, `Alt+G` Switcher, theme toggle) and `QuickTutorial` (`?reset=1`) in `E:\Kodingan\stafford-sso\src\components\StaffordShell.tsx` and `E:\Kodingan\stafford-sso\src\components\QuickTutorial.tsx` (depends on T013)
- [x] T015 [US1][US3][US5] Build Interactive Landing Page (`/`) with 3 client-side simulations (60s SSO & Anti-Replay, 4-App RBAC Matrix, Global Logout & Outbox Fan-Out) in `E:\Kodingan\stafford-sso\src\components\LandingSimulations.tsx` and `E:\Kodingan\stafford-sso\src\app\page.tsx` (depends on T005, T013)
- [x] T016 [US1] Build Central Login page (`/login`) with dual-hash login form and `NODE_ENV=production` demo panel lockdown in `E:\Kodingan\stafford-sso\src\app\login\page.tsx` (depends on T010, T013)
- [x] T017 [US5] Build GSI Fleet Launcher page (`/launcher`) consuming `/api/v1/fleet/manifest` with live health indicators and latency `ms` in `E:\Kodingan\stafford-sso\src\app\launcher\page.tsx` (depends on T012, T014)
- [x] T018 [US3] Build Canonical RBAC Role Directory page (`/directory`) with role/division management and cross-app mapping preview in `E:\Kodingan\stafford-sso\src\app\directory\page.tsx` (depends on T011, T014)

**Checkpoint**: Phase 1 (`STAFFORD_ROLLOUT_PHASE=1`) berfungsi penuh dan siap demo/UAT mandiri.

---

## Phase 2 (`STAFFORD_ROLLOUT_PHASE >= 2`): 60s SSO Handoff, Outbox Identity Fan-Out & WCAG HEX Role Badges

**Goal**: Mengaktifkan SSO 60 detik lintas aplikasi (`authorize`/`exchange`), fan-out asinkron `stafford.identity.synced` ke RAHMA/PRESTON/DERBY, dan Draggable WCAG HEX Picker untuk Role Badges.

**Independent Test**: Uji `GET /api/sso/authorize` + `POST /api/sso/exchange` (sukses <= 60s, ditolak `401` pada replay/expired, ditolak `403` jika Phase < 2), dan uji `OutboxWorkerService` mengirim `HMAC-SHA256` ke RAHMA/PRESTON/DERBY.

- [x] T019 [US2] Implement `HMAC-SHA256` SSO token signing/verification (60s TTL, claims: `jti`, `user_id`, `email`, `full_name`, `avatar_url`, `canonical_role`, `division_code`, `target_app`) and Fleet webhook signing in `E:\Kodingan\stafford-sso\src\lib\bridge.ts` (depends on T003, T006)
- [x] T020 [US2] Implement `GET /api/sso/authorize` and `POST /api/sso/exchange` (gated by `isPhaseEnabled(2)`, atomic `SsoTokenNonce.consumedAt` anti-replay via `pg.Pool`) in `E:\Kodingan\stafford-sso\src\app\api\sso\authorize\route.ts` and `E:\Kodingan\stafford-sso\src\app\api\sso\exchange\route.ts` (depends on T004, T007, T019)
- [x] T021 [US4] Implement `OutboxWorkerService` (`stafford.identity.synced` & `user.session.revoked` fan-out to `/api/v1/bridge/identity-sync` on RAHMA, PRESTON, DERBY) and `POST /api/v1/admin/outbox/process` in `E:\Kodingan\stafford-sso\src\adapters\outbox-worker.ts` and `E:\Kodingan\stafford-sso\src\app\api\v1\admin\outbox\process\route.ts` (depends on T004, T019)
- [x] T022 [US4] Wire atomic `OutboxEvent` creation into `AuthService` (register/password change) and `DirectoryService` (user create/update/deactivate) when `isPhaseEnabled(2)` in `E:\Kodingan\stafford-sso\src\services\auth-service.ts` and `E:\Kodingan\stafford-sso\src\services\directory-service.ts` (depends on T010, T011, T021)
- [x] T023 [US3] Build `HexRolePicker` (Draggable `#RRGGBB` + auto WCAG contrast) and integrate into `/directory` (`User.badgeHex`) when `isPhaseEnabled(2)` in `E:\Kodingan\stafford-sso\src\components\HexRolePicker.tsx` and `E:\Kodingan\stafford-sso\src\app\directory\page.tsx` (depends on T005, T018)

**Checkpoint**: Phase 2 (`STAFFORD_ROLLOUT_PHASE=2`) mengaktifkan SSO lintas aplikasi dan sinkronisasi Outbox.

---

## Phase 3 (`STAFFORD_ROLLOUT_PHASE >= 3`): Global SLO, Remote Session Manager, OTP Reset, Print & PDF Manual

**Goal**: Melengkapi fitur enterprise Phase 3: Global Single Logout (`?global=1`), `/security` Remote Device Session Revoke, OTP 6-digit reset mandiri, `StorageAdapter` audit export, cetak A4 Landscape / Mode Polosan, `docs-manual/generate-pdf.js`, dan `npm run prod:harden-users`.

**Independent Test**: Uji `POST /api/auth/logout?global=1`, cabut sesi perangkat di `/security`, uji OTP 6-digit (`429`/5-attempt lock), ekspor laporan audit via `LocalStorageAdapter`, dan jalankan `node docs-manual/generate-pdf.js`.

- [x] T024 [US2] Upgrade `POST /api/auth/logout?global=1` (Phase 3 gate `403`, revoke `ActiveSession`/`RevokedToken`, update `User.minTokenIat`, queue `user.session.revoked` fan-out) in `E:\Kodingan\stafford-sso\src\app\api\auth\logout\route.ts` (depends on T010, T021)
- [x] T025 [US1] Implement 6-digit OTP request & verification (`OtpChallenge`, `crypto.timingSafeEqual`, max 5 attempts, rate limit `429`, Phase 3 gate) in `E:\Kodingan\stafford-sso\src\app\api\auth\otp\request\route.ts` and `E:\Kodingan\stafford-sso\src\app\api\auth\otp\verify\route.ts` (depends on T006, T008, T022)
- [x] T026 [US6] Implement `StorageAdapter` (`LocalStorageAdapter` & `SharePointStorageAdapter`) and `SessionAnalyticsService` (`pg.Pool` parameterized queries for active sessions & audit events) in `E:\Kodingan\stafford-sso\src\adapters\storage.ts` and `E:\Kodingan\stafford-sso\src\services\session-analytics-service.ts` (depends on T004)
- [x] T027 [US6] Implement `/api/v1/security/sessions` (`GET`) and `/api/v1/security/sessions/[jti]` (`DELETE` Remote Session Revoke) + profile `.JSON` backup export in `E:\Kodingan\stafford-sso\src\app\api\v1\security\sessions\route.ts` and `E:\Kodingan\stafford-sso\src\app\api\v1\security\sessions\[jti]\route.ts` (depends on T007, T026)
- [x] T028 [US6] Build `/security` page (active devices/sessions table, Remote Session Revoke, `.JSON` backup, A4 Landscape & Mode Polosan print report) in `E:\Kodingan\stafford-sso\src\app\security\page.tsx` (depends on T014, T027)
- [x] T029 [P] [US1] Implement `npm run prod:harden-users` CLI (`--deactivate` / `--rotate` default dev passwords) in `E:\Kodingan\stafford-sso\scripts\harden-users.ts`
- [x] T030 [P] [US6] Create automated PDF manual generator (`docs-manual/User-Manual.pdf`) in `E:\Kodingan\stafford-sso\docs-manual\generate-pdf.js`

**Checkpoint**: Seluruh fitur Phase 1–3 STAFFORD selesai dan siap diverifikasi.

---

## 3-Tier Vitest Suite & Final Verification

**Purpose**: Pengujian komprehensif (Unit, PostgreSQL Integration, Stress 10.000 validasi token), typecheck, dan production build tanpa experimental warning.

- [x] T031 [P] [US1][US2][US3] Write Tier-1 Vitest unit tests (dual-hash `scryptSync` + `bcryptjs`, 6 `canonical_role` mappings, WCAG HEX contrast, `HMAC-SHA256` SSO sign/verify + expiry) in `E:\Kodingan\stafford-sso\tests\unit\auth-and-rbac.test.ts`
- [x] T032 [P] [US2][US3][US4][US6] Write Tier-2 PostgreSQL integration tests (`SsoTokenNonce` anti-replay `401`, `pwdSig`/`minTokenIat` revocation, `403` RBAC hierarchy & rollout gate, atomic `OutboxEvent` transaction, OTP 5-attempt lock) in `E:\Kodingan\stafford-sso\tests\integration\sso-outbox-security.test.ts` (depends on T020, T022, T024, T025)
- [x] T033 [P] [US2] Write Tier-3 Vitest stress benchmark validating **10,000 SSO token verifications** within target latency budget in `E:\Kodingan\stafford-sso\tests\stress\sso-token-benchmark.test.ts` (depends on T019)
- [x] T034 Run `npm run typecheck`, `npm test`, and `npm run build` (verify zero TypeScript errors, zero experimental warnings on `next start`, and execute `quickstart.md` validation) in `E:\Kodingan\stafford-sso` (depends on T031, T032, T033)

---

## Dependencies & Execution Order

1. **Setup & Foundation (`T001`–`T009`)**: Wajib selesai sebelum seluruh fase UI/API; `T002`–`T006` dan `T009` dapat berjalan paralel.
2. **Phase 1 (`T010`–`T018`)**: MVP portal login, direktori RBAC, dan Fleet Launcher.
3. **Phase 2 (`T019`–`T023`)**: SSO 60 detik, Outbox fan-out ke RAHMA/PRESTON/DERBY, dan WCAG HEX Role Badges.
4. **Phase 3 (`T024`–`T030`)**: Global SLO, Remote Session Revoke, OTP 6-digit, A4/Polosan Print, `prod:harden-users`, dan `generate-pdf.js`.
5. **Verification (`T031`–`T034`)**: `T031`–`T033` paralel, ditutup oleh `T034`.
