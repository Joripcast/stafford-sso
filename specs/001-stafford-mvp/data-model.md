# Data Model: STAFFORD (`stafford_sso`)

**Feature**: `001-stafford-mvp` | **Schema**: [prisma/schema.prisma](../../prisma/schema.prisma)

---

## 1. Entitas Utama

| Model Prisma | Tabel DB | Fungsi Utama | Relasi & Batasan Kunci |
|---|---|---|---|
| `User` | `users` | Identitas tunggal PT GSI | `email` unik (lowercase), `passwordHash` (`scrypt` / `bcrypt`), `pwdSig` (16-char), `canonicalRole`, `divisionCode`, `badgeHex` (`#RRGGBB`), `isActive`, `minTokenIat` |
| `UserRoleMapping` | `user_role_mappings` | Pemetaan peran per aplikasi target | `@@unique([userId, targetApp])`, `nativeRole`, `isOverride` |
| `SsoTokenNonce` | `sso_token_nonces` | Anti-replay SSO 60 detik | `jti` PK, `targetApp`, `expiresAt`, `consumedAt` (atomik non-null saat `exchange`) |
| `ActiveSession` | `active_sessions` | Pelacakan sesi perangkat & aplikasi | `jti` unik, `deviceLabel`, `ipAddress`, `issuedApps[]`, `revokedAt` |
| `OutboxEvent` | `outbox_events` | Fan-out `stafford.identity.synced` & `user.session.revoked` | `targetApp` (`RAHMA` \| `PRESTON` \| `DERBY`), `payload` (`JsonB`), `status` (`PENDING` \| `PROCESSED` \| `FAILED`), `attempts` |
| `AuditEvent` | `audit_events` | Jejak audit keamanan & perubahan RBAC | `actorId` (nullable), `eventType`, `entityType`, `entityId`, `metadata` (`JsonB`) |
| `OtpChallenge` | `otp_challenges` | Reset sandi & aktivasi mandiri 6-digit | `otpHash`, `purpose`, `attempts` (maks 5), `expiresAt`, `consumedAt` |

---

## 2. Transisi Status Kunci

1. **SSO Token (`SsoTokenNonce`)**:
   - `ISSUED` (`consumedAt = null`, `now <= expiresAt`) → `CONSUMED` (`consumedAt = NOW()` saat `POST /api/sso/exchange`).
   - Setiap percobaan kedua pada `jti` yang sudah memiliki `consumedAt != null` atau `now > expiresAt` → `HTTP 401`.
2. **Active Session (`ActiveSession`)**:
   - `ACTIVE` (`revokedAt = null`, `now <= expiresAt`) → `REVOKED` (`revokedAt = NOW()` via Remote Session Revoke, ganti sandi, atau Global SLO).
3. **Outbox Event (`OutboxEvent`)**:
   - `PENDING` → `PROCESSED` (HTTP `200` dari `/api/v1/bridge/identity-sync`) atau `FAILED` (increment `attempts`, simpan `lastError`).
