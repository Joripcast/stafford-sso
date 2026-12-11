# Interface Contracts: STAFFORD SSO & Fleet Manifest

---

## 1. `GET /api/sso/authorize` *(Phase 2+)*

Menerbitkan *ephemeral authorization token* sekali pakai (TTL 60 detik) untuk berpindah ke aplikasi armada target.

- **Auth**: Cookie sesi `stafford_session` yang valid (`guard.ts`).
- **Query Parameters**:
  - `targetApp`: `"RAHMA" | "PRESTON" | "DERBY"` (wajib)
  - `redirect`: `"1"` (opsional — jika `"1"`, langsung HTTP `302` ke `${TARGET_BASE_URL}/api/auth/sso-consume?token=...`; jika tidak, kembalikan JSON).
- **Token Claims** (`HMAC-SHA256` dengan `GSI_BRIDGE_SECRET`):
```json
{
  "jti": "uuid-v4",
  "user_id": "uuid",
  "email": "staff.hc@gsi.co.id",
  "full_name": "Sari Wijaya",
  "avatar_url": null,
  "canonical_role": "HC_OFFICER",
  "division_code": "HCGA",
  "target_app": "PRESTON",
  "iat": 1796900000,
  "exp": 1796900060
}
```
- **Response `200 OK`** (JSON mode):
```json
{
  "success": true,
  "data": {
    "targetApp": "PRESTON",
    "token": "<payloadB64>.<sigB64>",
    "consumeUrl": "http://localhost:3000/api/auth/sso-consume?token=...",
    "expiresInSeconds": 60
  }
}
```
- **Errors**: `401 Unauthorized` (belum login), `400 Bad Request` (`targetApp` invalid), `403 Forbidden` (`STAFFORD_ROLLOUT_PHASE < 2`).

---

## 2. `POST /api/sso/exchange` *(Phase 2+)*

Memvalidasi dan menukar *ephemeral authorization token* dari aplikasi penerima (`RAHMA`, `PRESTON`, `DERBY`) secara atomik (anti-replay `SsoTokenNonce`).

- **Headers Wajib**:
  - `X-GSI-Source`: `"RAHMA" | "PRESTON" | "DERBY"`
  - `X-GSI-Timestamp`: Unix epoch seconds ($\pm 300$ detik)
  - `X-GSI-Event-Id`: UUID v4
  - `X-GSI-Signature`: `HMAC-SHA256(GSI_BRIDGE_SECRET, "${timestamp}.${eventId}.${rawBody}")`
- **Request Body**:
```json
{
  "token": "<payloadB64>.<sigB64>",
  "targetApp": "PRESTON"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "valid": true,
    "jti": "uuid-v4",
    "user": {
      "id": "uuid",
      "email": "staff.hc@gsi.co.id",
      "fullName": "Sari Wijaya",
      "avatarUrl": null,
      "canonicalRole": "HC_OFFICER",
      "divisionCode": "HCGA",
      "nativeRole": "HRD"
    }
  }
}
```
- **Errors**: `401 Unauthorized` (signature salah, token kedaluwarsa $> 60$s, `targetApp` tidak cocok, `jti` sudah pernah dikonsumsi, atau user tidak aktif), `403 Forbidden` (`STAFFORD_ROLLOUT_PHASE < 2`).

---

## 3. `GET /api/v1/fleet/manifest` *(Phase 1+)*

Mengembalikan manifest aplikasi GSI Fleet beserta status kesehatan `/api/health` dan latensi (`ms`) ber-cache ringan (10 detik). Jika pengguna terautentikasi, menyertakan `nativeRole` masing-masing aplikasi.

- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "idp": {
      "app": "STAFFORD",
      "name": "Stafford",
      "accentHex": "#4338CA",
      "baseUrl": "http://localhost:3002",
      "rolloutPhase": 3
    },
    "cachedAt": "2026-12-10T08:50:00.000Z",
    "apps": [
      {
        "id": "RAHMA",
        "name": "Rahma",
        "tagline": "KPI Governance & Mitigasi PICA",
        "accentHex": "#0084D1",
        "baseUrl": "http://localhost:3456",
        "health": { "status": "HEALTHY", "ok": true, "latencyMs": 12 },
        "userNativeRole": "DIV_LEADER"
      },
      {
        "id": "PRESTON",
        "name": "Preston",
        "tagline": "Rekrutmen, Kontrak & Kanban",
        "accentHex": "#0A7B83",
        "baseUrl": "http://localhost:3000",
        "health": { "status": "HEALTHY", "ok": true, "latencyMs": 9 },
        "userNativeRole": "HRD"
      },
      {
        "id": "DERBY",
        "name": "Derby",
        "tagline": "Knowledge & Handover Vault",
        "accentHex": "#D97706",
        "baseUrl": "http://localhost:3001",
        "health": { "status": "HEALTHY", "ok": true, "latencyMs": 11 },
        "userNativeRole": "HC_ADMIN"
      }
    ]
  }
}
```

---

## 4. Endpoint Pendukung Lainnya

- `POST /api/auth/login`: Verifikasi dual-hash (`scryptSync` + `bcryptjs`) + rate limit `429` + penerbitan `ActiveSession` & cookie `HttpOnly`.
- `POST /api/auth/logout` & `POST /api/auth/logout?global=1`: Revokasi `jti` lokal + fan-out `user.session.revoked` ke RAHMA, PRESTON, DERBY (Phase 3).
- `POST /api/auth/otp/request` & `POST /api/auth/otp/verify`: OTP 6-digit (`crypto.timingSafeEqual`, maks 5 percobaan) untuk reset sandi & aktivasi akun (Phase 3).
- `GET / PATCH /api/v1/directory/users` & `PATCH /api/v1/directory/users/[id]`: Manajemen `canonicalRole`, `divisionCode`, `badgeHex`, `isActive` + penguncian hierarki RBAC (`403`) + atomik `OutboxEvent` (`stafford.identity.synced`).
- `GET /api/v1/security/sessions` & `DELETE /api/v1/security/sessions/[jti]`: Daftar sesi perangkat & Remote Session Revoke (Phase 3).
- `GET /api/health`: Probe kesehatan `stafford_sso` & `StorageAdapter`.
