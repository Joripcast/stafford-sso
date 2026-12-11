# Product Requirements Document (PRD) & UI/UX Specification: STAFFORD MVP

**Feature Branch**: `001-stafford-mvp`  
**Created**: 2026-12-10  
**Status**: Draft  
**Organization**: PT Global Service Indonesia (GSI — Digital Solution / Human Capital / CPMD)  
**Product Name**: **STAFFORD** (*Single Token Access For Fleet Operations & Role Directory*)  
**Product Classification**: `software` (`page-type="software"`, `site-kind="software"`)  
**Constitution Reference**: [../../.specify/memory/constitution.md](../../.specify/memory/constitution.md) (`v1.0.0`)

---

## 1. Visi Produk & Posisi dalam "GSI Fleet Ecosystem"

### 1.1 Filosofi & Penamaan
**STAFFORD** mengambil nama dari stasiun persimpangan strategis **Stafford** pada jalur *West Coast Main Line (WCML)* Inggris—titik temu yang menyatukan jalur Midlands (**DERBY**) dengan jalur utama menuju utara (**PRESTON** dan **RAHMA**)—sekaligus bermakna fonetik *"Staff-ID"* sebagai pusat identitas tunggal karyawan dan pemagang **PT Global Service Indonesia (GSI)**.

### 1.2 Konfigurasi Port & Identitas Ekosistem

| Aplikasi | Peran Ekosistem | URL Lokal Default | Env Variable | Aksen Identitas |
|---|---|---|---|---|
| **STAFFORD** | Central IdP, SSO Portal, RBAC Directory & Fleet Launcher | `http://localhost:3002` | `STAFFORD_BASE_URL` | Royal Indigo (`#4338CA`) |
| **PRESTON** | Rekrutmen, E-Dokumen, Kontrak & Kanban Tugas | `http://localhost:3000` | `PRESTON_BASE_URL` | Petrol Teal (`#0A7B83`) |
| **DERBY** | Knowledge Repository, Day-1 Playbooks & Handover Gate | `http://localhost:3001` | `DERBY_BASE_URL` | Signal Amber-Gold (`#D97706`) |
| **RAHMA** | Corporate KPI Governance & Mitigasi Risiko PICA | `http://localhost:3456` | `RAHMA_BASE_URL` | Cerulean (`#0084D1`) |

### 1.3 Tujuan Utama
Mewujudkan **satu akun, satu kata sandi, dan satu matriks RBAC yang konsisten** di seluruh aplikasi PT GSI secara *loosely-coupled* tanpa menggabungkan database masing-masing aplikasi (`stafford_sso`, `rahma_kpi`, `preston_dev`, `derby`).

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Gerbang Login Terpusat & Dual-Hash Password Engine (Priority: P1)

Sebagai karyawan atau pemagang PT GSI (`@gsi.co.id`), saya ingin masuk melalui satu portal login terpusat `/login` di STAFFORD dengan satu kata sandi tunggal—meskipun hash sandi historis saya berasal dari `scryptSync` (RAHMA) maupun `bcryptjs` (PRESTON/DERBY)—serta dapat mereset kata sandi secara mandiri melalui OTP 6-digit.

**Why this priority**: Menjadi pintu masuk tunggal (*Single Source of Identity*) bagi seluruh armada GSI tanpa memaksa migrasi paksa kata sandi pengguna lama.

**Independent Test**: Menguji login dengan hash `scrypt:` dan `$2b$` bcrypt di `/login`, menguji rate limiter (`HTTP 429`), dan menguji alur OTP 6-digit (`crypto.timingSafeEqual`, hangus setelah 5x salah tebak) serta pemutakhiran hash otomatis saat ganti sandi.

**Acceptance Scenarios**:
1. **Given** pengguna memiliki `passwordHash` berformat `scrypt:` (RAHMA) atau `$2a$`/`$2b$` (PRESTON/DERBY), **When** pengguna login di `/login`, **Then** mesin autentikasi mendeteksi format hash secara otomatis, memverifikasi sandi, dan menerbitkan cookie sesi `HttpOnly` + `SameSite=Lax` + `Secure` (di HTTPS/produksi).
2. **Given** pengguna mengganti kata sandi (mandiri atau via OTP 6-digit), **When** verifikasi berhasil, **Then** hash baru disimpan, `pwdSig` dirotasi untuk menggugurkan sesi lama, dan event `stafford.identity.synced` diantrekan ke Outbox.
3. **Given** pengguna salah memasukkan OTP sebanyak 5 kali atau login melebihi batas *sliding-window rate limiter*, **When** request berikutnya dikirim, **Then** OTP dibatalkan dan rate limiter mengembalikan `HTTP 429` dengan header `Retry-After`.

---

### User Story 2 - Protokol SSO Handoff & Global Single Logout (Priority: P1)

Sebagai pengguna yang sudah terautentikasi di STAFFORD (atau mengeklik aplikasi tujuan di **GSI Fleet App Switcher**), saya ingin langsung masuk ke **RAHMA**, **PRESTON**, atau **DERBY** dalam satu klik tanpa login ulang melalui token sekali pakai berumur 60 detik, dan dapat keluar serentak dari seluruh aplikasi melalui **Global Single Logout**.

**Why this priority**: Menghilangkan login berulang antar aplikasi dan menjamin pencabutan sesi instan secara menyeluruh saat pengguna logout.

**Independent Test**: Memanggil `GET /api/sso/authorize` + `POST /api/sso/exchange`, memverifikasi token `HMAC-SHA256` 60 detik dengan klaim lengkap (`jti`, `canonical_role`, `division_code`, `target_app`), menguji penolakan token kedaluwarsa (> 60s) dan replay `jti` (`HTTP 401`), serta memverifikasi `POST /api/auth/logout?global=1`.

**Acceptance Scenarios**:
1. **Given** pengguna aktif meminta akses ke aplikasi target (`RAHMA` | `PRESTON` | `DERBY`), **When** `GET /api/sso/authorize` dipanggil, **Then** STAFFORD menerbitkan *ephemeral authorization token* `HMAC-SHA256` (`GSI_BRIDGE_SECRET`) berumur **60 detik** berisi `jti`, `user_id`, `email`, `full_name`, `avatar_url`, `canonical_role`, `division_code`, dan `target_app`.
2. **Given** aplikasi penerima menukar/memvalidasi token melalui `POST /api/sso/exchange` dalam $\le 60$ detik, **When** tanda tangan valid dan `jti` belum ada di `sso_consumed_nonces`, **Then** STAFFORD mencatat `jti` sebagai terpakai dan mengembalikan klaim identitas terverifikasi; percobaan kedua dengan `jti` sama ditolak dengan `HTTP 401`.
3. **Given** pengguna memanggil `POST /api/auth/logout?global=1`, **When** diproses, **Then** STAFFORD mencabut `jti` sesi aktif ke blocklist, memperbarui `minTokenIat`, dan mengirim sinyal pencabutan sesi bertanda tangan `HMAC-SHA256` ke RAHMA, PRESTON, dan DERBY.

---

### User Story 3 - Canonical RBAC Role Directory & Pemetaan Lintas Program (Priority: P1)

Sebagai `SYSTEM_ADMIN` atau `HC_OFFICER`, saya ingin mengelola `canonical_role` dan `division_code` (`OPS`, `COM`, `FIN`, `HCGA`, `ITDT`) di `/directory` agar setiap peran otomatis dipetakan secara deterministik ke peran native RAHMA, PRESTON, dan DERBY dengan penguncian hierarki RBAC di level API.

**Why this priority**: Menjamin prinsip *least-privilege* yang seragam di seluruh ekosistem dan mencegah eskalasi hak akses tidak sah.

**Independent Test**: Mengubah `canonical_role` dan `division_code` via API `/api/v1/directory/users/[id]`, memverifikasi penolakan `HTTP 403` untuk non-admin yang mencoba menaikkan peran, dan memeriksa pencatatan pada `audit_events`.

**Acceptance Scenarios**:
1. **Given** admin menetapkan `canonical_role` dan `division_code` pada pengguna di `/directory`, **When** disimpan, **Then** sistem memvalidasi pemetaan ke peran lokal RAHMA, PRESTON, dan DERBY sesuai **Canonical GSI Role Matrix** (Bagian 4.2) dan mencatat perubahan di `audit_events`.
2. **Given** pengguna non-admin mencoba memodifikasi `canonical_role` atau menaikkan peran ke `SYSTEM_ADMIN`, **When** request dikirim ke API, **Then** server menolak dengan `HTTP 403 Forbidden`.
3. **Given** `guard.ts` memvalidasi sesi dengan cache 15 detik, **When** `isActive` menjadi `false` atau `canonical_role` berubah, **Then** perubahan status/peran langsung ditegakkan di sisi server.

---

### User Story 4 - Transactional Outbox Identity Fan-Out (Priority: P1)

Sebagai sistem IdP terpusat, setiap kali akun dibuat, peran diubah, akun dinonaktifkan (`isActive = false`), avatar diperbarui, atau kata sandi diganti di STAFFORD, sistem harus menyimpan event `stafford.identity.synced` secara atomik ke `outbox_events` dan mengirimkannya secara asinkron ke `/api/v1/bridge/identity-sync` di RAHMA, PRESTON, dan DERBY.

**Why this priority**: Menjaga konsistensi data pengguna lintas 4 aplikasi tanpa ketergantungan sinkronisasi waktu-nyata yang rapuh.

**Independent Test**: Membuat/memperbarui user dalam satu transaksi DB, memverifikasi record `outbox_events`, dan menjalankan `OutboxWorkerService` untuk memverifikasi header `X-GSI-Source: STAFFORD`, `X-GSI-Timestamp`, `X-GSI-Event-Id`, dan `X-GSI-Signature`.

**Acceptance Scenarios**:
1. **Given** admin membuat akun atau menonaktifkan user (`isActive = false`), **When** transaksi DB commit, **Then** 3 target event `stafford.identity.synced` (untuk `RAHMA`, `PRESTON`, `DERBY`) tersimpan di `outbox_events` secara atomik.
2. **Given** `OutboxWorkerService` memproses antrean, **When** mengirim ke `${APP_BASE_URL}/api/v1/bridge/identity-sync`, **Then** payload dikirim dengan tanda tangan `HMAC-SHA256` dan `X-GSI-Event-Id` unik untuk idempotensi di penerima.

---

### User Story 5 - GSI Fleet Launcher & Live Health Telemetry (Priority: P2)

Sebagai pengguna GSI, saya ingin membuka `/launcher` yang menampilkan status kesehatan *real-time* (`/api/health` + latensi ms) untuk **RAHMA**, **PRESTON**, dan **DERBY** beserta lencana peran saya di tiap aplikasi, serta menyediakan `GET /api/v1/fleet/manifest` bagi App Switcher di aplikasi lain.

**Why this priority**: Memberikan pusat kendali operasional armada yang cepat dan transparan bagi seluruh staf.

**Independent Test**: Memanggil `GET /api/v1/fleet/manifest` dan membuka `/launcher`, memverifikasi probe status hijau/kuning/merah + latensi ms, serta menguji tombol lompat 1-klik ke aplikasi target.

**Acceptance Scenarios**:
1. **Given** pengguna membuka `/launcher`, **When** halaman dimuat, **Then** sistem menampilkan bento-grid 3 aplikasi armada dengan status `/api/health` (hijau/kuning/merah), latensi dalam `IBM Plex Mono` (`ms`), lencana peran pengguna di tiap aplikasi, dan tombol luncurkan 1-klik.
2. **Given** aplikasi lain (RAHMA/PRESTON/DERBY) memanggil `GET /api/v1/fleet/manifest`, **When** request diterima, **Then** STAFFORD mengembalikan manifest ringan ber-cache berisi metadata aplikasi, URL, dan status kesehatan terkini.

---

### User Story 6 - Manajemen Sesi Aktif, Perangkat & Audit Trail Keamanan (Priority: P3)

Sebagai pengguna atau administrator di `/security`, saya ingin melihat daftar sesi aktif lintas perangkat/aplikasi, mencabut sesi tertentu dari jarak jauh (*Remote Session Revoke*), mengekspor cadangan profil `.JSON`, dan mencetak laporan audit akses maupun matriks RBAC dalam format **A4 Landscape** atau **Mode Polosan**.

**Why this priority**: Memenuhi standar kepatuhan audit korporasi PT GSI dan memberi kendali penuh kepada pengguna atas perangkat yang terhubung.

**Independent Test**: Membuka `/security`, mencabut satu sesi aktif perangkat, mengekspor `.JSON`, dan memverifikasi tampilan cetak `@media print` A4 Landscape & Mode Polosan.

**Acceptance Scenarios**:
1. **Given** pengguna memiliki beberapa sesi aktif, **When** pengguna menekan **Cabut Sesi** pada perangkat tertentu di `/security`, **Then** `jti` sesi tersebut masuk ke `RevokedToken` dan request berikutnya dengan sesi itu ditolak (`HTTP 401`).
2. **Given** `SYSTEM_ADMIN` mencetak laporan audit atau matriks RBAC di `/security` atau `/directory`, **When** `@media print` aktif, **Then** laporan tersusun rapi dalam **A4 Landscape** (`break-before: page` & `break-inside: avoid`) atau **Mode Polosan** hemat tinta tanpa sidebar/tombol navigasi.

---

### Edge Cases

- **Token SSO Kedaluwarsa atau Replay (`> 60s` / `jti` duplikat)**: `POST /api/sso/exchange` MUST menolak dengan `HTTP 401` dan mencatat percobaan mencurigakan di `audit_events`.
- **Ketidaksesuaian `target_app`**: Token SSO yang diterbitkan untuk `DERBY` MUST ditolak bila ditukar oleh `PRESTON` atau `RAHMA`.
- **Salah Satu Aplikasi Armada Offline**: Jika RAHMA/PRESTON/DERBY tidak terjangkau saat `OutboxWorkerService` berjalan, item tetap `PENDING`/`FAILED` dengan counter `attempts` untuk *retry* tanpa menggagalkan operasi di STAFFORD.
- **Produksi Tanpa Secret Memadai**: Jika `NODE_ENV=production` dan `STAFFORD_SESSION_SECRET` / `GSI_BRIDGE_SECRET` $< 64$ karakter, server MUST *fail-fast* saat startup.
- **Rollout Phase Gate (`STAFFORD_ROLLOUT_PHASE`)**: Fitur Phase 2/3 yang diakses saat `STAFFORD_ROLLOUT_PHASE` lebih rendah MUST ditolak dengan `HTTP 403`.

---

## 3. Functional & Non-Functional Requirements

### 3.1 Functional Requirements

- **FR-001 (Central Auth & Dual-Hash)**: Sistem MUST menyediakan `/login` dan `POST /api/auth/login` yang mendukung verifikasi dual-hash (`scryptSync` dan `bcryptjs`) serta menerbitkan cookie sesi `HttpOnly`, `SameSite=Lax`, `Secure` (otomatis di HTTPS/produksi).
- **FR-002 (OTP 6-Digit Self-Service)**: Pada Phase 3, sistem MUST menyediakan alur OTP 6-digit (`crypto.timingSafeEqual`, TTL pendek, hangus setelah 5x salah tebak) untuk reset kata sandi mandiri dan aktivasi akun.
- **FR-003 (SSO Authorize & Exchange)**: Pada Phase 2+, sistem MUST menyediakan `GET /api/sso/authorize` dan `POST /api/sso/exchange` menggunakan token `HMAC-SHA256` 60 detik dengan klaim `jti`, `user_id`, `email`, `full_name`, `avatar_url`, `canonical_role`, `division_code`, dan `target_app`, serta anti-replay `SsoConsumedNonce`.
- **FR-004 (Global Single Logout)**: Pada Phase 3, `POST /api/auth/logout?global=1` MUST mencabut `jti` lokal dan mengirim sinyal `user.session.revoked` ke RAHMA, PRESTON, dan DERBY.
- **FR-005 (Canonical Role Directory)**: Sistem MUST mengelola `canonical_role` (6 peran) dan `division_code` (`OPS`, `COM`, `FIN`, `HCGA`, `ITDT`) di `/directory`, menegakkan hierarki RBAC di server (`HTTP 403` untuk non-admin), dan mencatat perubahan di `audit_events`.
- **FR-006 (Transactional Outbox Fan-Out)**: Pada Phase 2+, mutasi akun/peran/status/sandi/avatar MUST menulis `stafford.identity.synced` ke `outbox_events` secara atomik dan mengirimkannya via `OutboxWorkerService` ke `/api/v1/bridge/identity-sync` milik RAHMA, PRESTON, dan DERBY.
- **FR-007 (Fleet Launcher & Manifest)**: Sistem MUST menyediakan `/launcher` dengan probe `/api/health` + latensi `ms` dan endpoint `GET /api/v1/fleet/manifest` ber-cache ringan.
- **FR-008 (Session Manager & Audit Reports)**: Sistem MUST menyediakan `/security` untuk daftar sesi aktif, *Remote Session Revoke*, ekspor cadangan profil `.JSON`, serta ekspor laporan via `LocalStorageAdapter`/`SharePointStorageAdapter` dan cetak A4 Landscape / Mode Polosan.
- **FR-009 (Interactive Landing & QoL)**: Halaman `/` MUST menyediakan 3 simulasi interaktif (*SSO 60s & Anti-Replay*, *Matriks RBAC 4-Aplikasi*, *Global Logout & Outbox Fan-Out*). Workspace MUST mendukung `Ctrl+K` / `⌘K` Command Palette, `Alt+G` Switcher, Role Context Strip, dan `?reset=1` Quick Tutorial.
- **FR-010 (Phased Rollout Gate)**: Seluruh kapabilitas dikendalikan non-destruktif oleh `STAFFORD_ROLLOUT_PHASE=1|2|3`.

### 3.2 Non-Functional Requirements

- **NFR-001 (Hybrid Database & Performance)**: PostgreSQL 18 (`stafford_sso`) dengan Prisma ORM (`prisma migrate deploy`) untuk skema/CRUD dan `pg.Pool` parameterized queries (`$1`, `$2`) untuk analitik sesi, log audit cepat, dan transaksi `BEGIN`/`COMMIT`.
- **NFR-002 (Defense-in-Depth Security)**: Sliding-window rate limiter (`HTTP 429`), CSRF `Origin` vs `Host`, HTTP Security Headers/CSP, `guard.ts` cek `isActive` + cache sinkronisasi peran 15 detik, `NODE_ENV=production` auto-lockdown, serta CLI `npm run prod:harden-users`.
- **NFR-003 (3-Tier Verification)**: Lulus `npm run typecheck`, unit tests, PostgreSQL integration tests, dan stress benchmark **10.000 validasi token SSO**.

---

## 4. Data Model (Prisma Schema `stafford_sso`) & Canonical RBAC Matrix

### 4.1 Key Entities

- **`User`**: `id` (UUID), `email` (unique, lowercase), `fullName`, `passwordHash` (`scrypt:` atau `$2b$`), `pwdSig`, `avatarUrl`, `canonicalRole` (`CanonicalRole`), `divisionCode` (`DivisionCode?`), `badgeHex` (WCAG HEX), `isActive` (Boolean), `minTokenIat` (BigInt?), `createdAt`, `updatedAt`.
- **`SessionRecord`**: `id` (UUID), `jti` (unique), `userId`, `deviceLabel`, `ipAddress`, `issuedApps` (`String[]`), `expiresAt`, `revokedAt`, `createdAt`.
- **`RevokedToken`**: `jti` (PK), `userId`, `expiresAt`, `revokedAt`.
- **`SsoConsumedNonce`**: `jti` (PK), `email`, `targetApp`, `expiresAt`.
- **`OutboxEvent`**: `id`, `eventType`, `targetApp` (`RAHMA` | `PRESTON` | `DERBY`), `targetUrl`, `payload` (`JsonB`), `status` (`PENDING` | `PROCESSED` | `FAILED`), `attempts`, `lastError`, `processedAt`, `createdAt`.
- **`AuditEvent`**: `id`, `actorId`, `eventType`, `entityType`, `entityId`, `metadata` (`JsonB`), `createdAt`.
- **`OtpChallenge`**: `id`, `email`, `otpHash`, `purpose` (`PASSWORD_RESET` | `ACCOUNT_ACTIVATION`), `attempts` (`Int`, max 5), `expiresAt`, `consumedAt`.

### 4.2 Canonical GSI Role Matrix

| `canonical_role` | RAHMA (`role`) | PRESTON (`role`) | DERBY (`role`) |
|---|---|---|---|
| `SYSTEM_ADMIN` | `CPMD_ADMIN` | `ADMIN` | `SUPER_ADMIN` |
| `EXECUTIVE_BOD` | `EXECUTIVE` | `HR_MANAGER` | `HC_ADMIN` |
| `HC_OFFICER` | `DIV_LEADER (HCGA)` | `HRD` / `HR_MANAGER` | `HC_ADMIN` |
| `DIVISION_MENTOR` | `DIV_LEADER` | `MENTOR` | `MENTOR` |
| `DIV_STAFF` | `DIV_LEADER` | `EMPLOYEE` | `DIV_STAFF` |
| `INTERN` | *Restricted / Read-Only Public View* | `INTERN` | `INTERN` |

---

## 5. Kontrak Endpoint API

| Method & Path | Fungsi | Auth / Gate |
|---|---|---|
| `POST /api/auth/login` | Login terpusat dual-hash (`scrypt` + `bcrypt`) | Public + Rate Limit (`429`) |
| `POST /api/auth/logout` | Logout lokal atau `?global=1` Global SLO (Phase 3) | Authenticated + CSRF |
| `POST /api/auth/otp/request` & `/verify` | Permintaan & verifikasi OTP 6-digit (Phase 3) | Public + Rate Limit (`429`) |
| `GET /api/sso/authorize` | Terbitkan token SSO `HMAC-SHA256` 60 detik (Phase 2+) | Authenticated |
| `POST /api/sso/exchange` | Validasi token & anti-replay `jti` dari aplikasi target (Phase 2+) | `GSI_BRIDGE_SECRET` / HMAC |
| `GET / PATCH /api/v1/directory/users` | Daftar & ubah `canonical_role`, `division_code`, `isActive` | `SYSTEM_ADMIN` / `HC_OFFICER` (hierarki `403`) |
| `GET /api/v1/fleet/manifest` | Manifest armada + status `/api/health` ber-cache ringan | Public / Internal Fleet |
| `GET /api/v1/security/sessions` & `DELETE /api/v1/security/sessions/[jti]` | Daftar sesi aktif & Remote Session Revoke (Phase 3) | Authenticated |
| `GET /api/health` | Healthcheck PostgreSQL `stafford_sso` & storage adapter | Public |

---

## 6. Spesifikasi UI/UX & Desain (`Design System RAHMA Revisi` + `/design-taste-frontend`)

1. **Identitas Visual & Warna**:
   - Wordmark **`Stafford`** (*title-case* humanist-wayfinding sejajar `Rahma`, `Preston`, `Derby`).
   - Aksen utama **Royal Indigo (`#4338CA`)** dipadukan dengan `#0084D1` (RAHMA), `#0A7B83` (PRESTON), `#D97706` (DERBY).
   - **Light Mode** di atas permukaan soft alabaster (`#F3F4F4` / `#F8FAFC`) dan **Night-Comfort Dark Mode** (slate gelap `#0B1120` / `#0F172A`, tanpa kontras ekstrem `#000000`/`#FFFFFF`).
   - **Tipografi**: `Figtree` untuk UI/judul; `IBM Plex Mono` untuk `jti`, kode divisi, port (`:3000`, `:3001`, `:3002`, `:3456`), latensi healthcheck (`ms`), dan timestamp audit.
2. **Halaman Utama Interaktif (`/`)**:
   - Menyajikan pratinjau langsung tanpa login melalui 3 simulasi:
     - **Simulasi 01**: Alur SSO 60 detik & pemblokiran replay/kedaluwarsa (`HTTP 401/422`).
     - **Simulasi 02**: Matriks Pemetaan RBAC 4-Aplikasi untuk seluruh 6 `canonical_role`.
     - **Simulasi 03**: Global Logout & Outbox Fan-Out saat `isActive = false`.
3. **Komponen Produktivitas & Cetak**:
   - **Draggable HEX Picker (`#RRGGBB`)** dengan kalkulasi kontras WCAG otomatis untuk *Role Badges*.
   - **Command Palette (`Ctrl+K` / `⌘K`)** & **Fleet Switcher (`Alt+G`)**, **Role Context Strip**, serta **`/launcher?reset=1`** Quick Tutorial.
   - **Cetak & PDF**: `@media print` **Mode Polosan** + **A4 Landscape** (`break-before: page` & `break-inside: avoid`), serta generator PDF `docs-manual/generate-pdf.js`.

---

## 7. Phased Rollout & Success Criteria

### 7.1 Phased Rollout (`STAFFORD_ROLLOUT_PHASE`)
- **Phase 1**: Central Login (Dual-Hash), Canonical Role Directory, Fleet Launcher + Live Healthcheck, Command Palette `Ctrl+K`, Light/Dark Mode.
- **Phase 2**: Seamless 60s SSO Handoff (`authorize`/`exchange`), Outbox Identity Sync ke RAHMA/PRESTON/DERBY, Studio HEX Role Badges.
- **Phase 3**: Global Single Logout (`SLO`), Remote Device Session Manager, OTP Self-Service Reset, Laporan Audit A4 Landscape & `docs-manual/generate-pdf.js`.

### 7.2 Measurable Success Criteria
- **SC-001**: 100% verifikasi dual-hash (`scrypt` + `bcrypt`), pemetaan 6 `canonical_role`, dan kalkulasi kontras WCAG HEX lulus di unit test.
- **SC-002**: 100% uji integrasi PostgreSQL (`jti` anti-replay, `pwdSig` revocation, `403` hierarki RBAC, Outbox transaction) lulus.
- **SC-003**: Stress benchmark **10.000 validasi token SSO** selesai dalam anggaran latensi target tanpa kebocoran memori.
- **SC-004**: `npm run typecheck` dan `next build` lulus dengan nol error dan nol experimental warning.
