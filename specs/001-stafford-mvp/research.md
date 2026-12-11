# Research: STAFFORD MVP Architecture & Technical Decisions

**Feature**: `001-stafford-mvp` | **Date**: 2026-12-10  
**Constitution**: `v1.0.0`

---

## 1. Hybrid Database Layer (`Prisma ORM` + `pg.Pool`)
- **Decision**: Gunakan Prisma ORM (`prisma migrate deploy`) untuk definisi skema relasional, migrasi produksi, dan CRUD standar pada `stafford_sso`; gunakan `pg.Pool` berparameter (`$1`, `$2`) untuk analitik sesi aktif, audit log kecepatan tinggi, serta transaksi atomik `BEGIN`/`COMMIT` pada penulisan `User` + `UserRoleMapping` + `OutboxEvent`.
- **Rationale**: Memenuhi Prinsip II Konstitusi STAFFORD sekaligus menghindari overhead ORM pada query analitik/audit bervolume tinggi.

## 2. Dual-Hash Password Engine (`scryptSync` + `bcryptjs`)
- **Decision**: `verifyPassword(plain, hash)` di `src/lib/security.ts` mendeteksi prefix `$2a$`/`$2b$`/`$2y$` (untuk `bcryptjs`) vs `scrypt:` / `<salt>:<hex>` (untuk `node:crypto.scryptSync` + `timingSafeEqual`). Saat pengguna mengganti kata sandi atau login sukses dengan hash lama, STAFFORD dapat memutakhirkan hash ke standar `bcryptjs` (atau `scrypt:` terstandar) dan merotasi `pwdSig`.
- **Rationale**: Memungkinkan migrasi mulus dari RAHMA (`scryptSync`) dan PRESTON/DERBY (`bcryptjs`) tanpa reset massal sandi pengguna.

## 3. Ephemeral 60s SSO Token (`authorize` & `exchange`)
- **Decision**: `GET /api/sso/authorize` menerbitkan token `HMAC-SHA256` (`GSI_BRIDGE_SECRET`) berumur **60 detik** berisi `jti`, `user_id`, `email`, `full_name`, `avatar_url`, `canonical_role`, `division_code`, `target_app`, `iat`, `exp` serta mencatat `jti` ke `SsoTokenNonce` (`consumedAt = null`). `POST /api/sso/exchange` memvalidasi token, memeriksa `target_app`, dan menandai `consumedAt = NOW()` secara atomik (`UPDATE ... WHERE jti = $1 AND consumed_at IS NULL`) untuk anti-replay mutlak.
- **Rationale**: Mencegah *race-condition replay* di lingkungan konkurensi tinggi.

## 4. Fleet Manifest & Health Telemetry (`GET /api/v1/fleet/manifest`)
- **Decision**: `GET /api/v1/fleet/manifest` melakukan probe paralel `/api/health` ke RAHMA (`:3456`), PRESTON (`:3000`), dan DERBY (`:3001`) dengan timeout pendek (`1500ms`) dan cache memori 10 detik agar UI Launcher dan App Switcher eksternal tetap responsif (< 20ms pada cache hit).

## 5. Design System RAHMA Revisi (Royal Indigo `#4338CA` + Alabaster `#F3F4F4`)
- **Decision**: Menggunakan `Figtree` & `IBM Plex Mono`, aksen **Royal Indigo (`#4338CA`)** di atas Light Mode Alabaster `#F3F4F4` dan Night-Comfort Dark Mode `#0B1120`/`#0F172A`, tanpa gradient berlebihan atau corner lancip (radius `14–16px`), serta dukungan `@media print` Mode Polosan + A4 Landscape.
