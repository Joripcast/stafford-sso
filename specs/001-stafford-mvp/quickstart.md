# Quickstart & Validation Guide: STAFFORD MVP

**Feature**: `001-stafford-mvp` | **Port**: `3002`

## 1. Prasyarat & Variabel Lingkungan (`.env`)

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/stafford_sso?schema=public"
STAFFORD_SESSION_SECRET="ganti-dengan-secret-acak-minimal-64-karakter-hex-untuk-produksi"
GSI_BRIDGE_SECRET="gsi-fleet-bridge-dev-secret-change-in-production-32chars"
STAFFORD_ROLLOUT_PHASE="3"
STAFFORD_BASE_URL="http://localhost:3002"
RAHMA_BASE_URL="http://localhost:3456"
PRESTON_BASE_URL="http://localhost:3000"
DERBY_BASE_URL="http://localhost:3001"
```

## 2. Setup Database & Build

```bash
npm install
npx prisma migrate deploy
npm run db:seed
npm run typecheck
npm test
npm run build
npm run start
```

## 3. Skenario Validasi Kunci

1. **Dual-Hash Login (`/login`)**: Masuk dengan akun berformat `scrypt:` maupun `$2b$` bcrypt; pastikan sesi `ActiveSession` tercatat dan cookie `HttpOnly` diterbitkan.
2. **SSO 60 Detik & Anti-Replay (`/api/sso/authorize` & `/api/sso/exchange`)**: Terbitkan token ke `PRESTON`/`DERBY`/`RAHMA`, tukar dalam $\le 60$ detik (sukses `200`), lalu ulangi `jti` yang sama (ditolak `401`).
3. **Directory RBAC & Outbox Fan-Out (`/directory`)**: Ubah `canonicalRole` user sebagai `SYSTEM_ADMIN` dan verifikasi terciptanya 3 record `OutboxEvent` (`RAHMA`, `PRESTON`, `DERBY`) serta penolakan `403` jika dilakukan oleh non-admin.
4. **Fleet Manifest (`/launcher` & `/api/v1/fleet/manifest`)**: Verifikasi status `/api/health` dan latensi `ms` untuk ketiga aplikasi armada.
5. **Global Logout & Remote Session Revoke (`/security`)**: Uji `POST /api/auth/logout?global=1` dan pencabutan sesi perangkat tertentu, serta cetak laporan A4 Landscape / Mode Polosan.
