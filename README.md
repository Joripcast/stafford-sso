# Stafford — GSI Unified SSO & Role Directory

**Stafford** (*Single Token Access For Fleet Operations & Role Directory*) adalah **Central Identity Provider (IdP)** dan **Unified SSO Portal** untuk ekosistem aplikasi **PT Global Service Indonesia (GSI)**, berjalan pada port `3002`.

---

## 1. Ekosistem Armada Aplikasi PT GSI

| Aplikasi | Port | Peran Utama | Aksen |
| :--- | :--- | :--- | :--- |
| **Stafford** | `:3002` | Central IdP, SSO Portal, Role Directory & Fleet Launcher | Royal Indigo (`#4338CA`) |
| **Rahma** | `:3456` | Corporate KPI Governance & Mitigasi PICA | Cerulean (`#0084D1`) |
| **Preston** | `:3000` | Rekrutmen, Kontrak & Kanban Tugas | Petrol Teal (`#0A7B83`) |
| **Derby** | `:3001` | Knowledge Repository & Exit-Handover Gate | Signal Amber-Gold (`#D97706`) |

---

## 2. Tata Cara Login, Signup / Aktivasi & Dashboard

### A. Login SSO (`/` atau `/login`)
1. Buka `http://localhost:3002` (atau klik **"Masuk dengan STAFFORD (GSI Single Sign-On)"** dari halaman login **Rahma**, **Preston**, atau **Derby**).
2. Pada tab **Masuk SSO**, masukkan **Email Korporat** (`@gsi.co.id`) dan **Kata Sandi**.
3. Stafford memverifikasi kata sandi secara transparan terhadap format **`scryptSync`** (bawaan Rahma) maupun **`bcryptjs`** (bawaan Preston & Derby).
4. Setelah login berhasil:
   - Jika berasal dari aplikasi lain (`?next=/api/sso/authorize?...`), browser otomatis diarahkan kembali ke aplikasi tujuan dengan token SSO sekali pakai berumur **60 detik**.
   - Jika masuk langsung ke Stafford, halaman `/` menampilkan **Dashboard Stafford** lengkap dengan menu navigasi (**Fleet Launcher**, **Role Directory**, **Sesi & Audit**), **Greeting sesuai jam** (*Selamat Pagi/Siang/Sore/Malam*), **Hari & Tanggal**, **Jam Digital**, serta **Jam Analog** dekoratif.

### B. Tata Cara Signup / Pembuatan Akun & Aktivasi OTP
1. **Pendaftaran Akun Baru (Admin / HC):**
   - `SYSTEM_ADMIN` atau `HC_OFFICER` membuka menu **Role Directory** (`/directory`), mengisi nama lengkap, email korporat, `canonical_role`, dan `division_code`, lalu menyimpan (`POST /api/v1/directory/users`).
   - Stafford otomatis mengirimkan event `stafford.identity.synced` bertanda tangan `HMAC-SHA256` ke endpoint `/api/v1/bridge/identity-sync` milik **Rahma**, **Preston**, dan **Derby**.
2. **Aktivasi Akun & Reset Kata Sandi Mandiri (Pengguna):**
   - Pada halaman utama `/` (tab **Aktivasi / Reset OTP**), masukkan email terdaftar lalu klik **Kirim OTP**.
   - Masukkan **Kode OTP 6-digit** (kedaluwarsa otomatis setelah 10 menit atau 5 kali salah tebak) dan tentukan kata sandi baru (minimal 8 karakter).

### C. Global Single Logout
- Klik **Keluar Global** di header atau via Command Palette (`Ctrl+K` / `⌘K`) untuk menjalankan `POST /api/auth/logout?global=1`, yang mencabut sesi aktif (`jti`) di Stafford sekaligus mengirim sinyal pencabutan sesi ke **Rahma**, **Preston**, dan **Derby**.

---

## 3. Matriks Peran Kanonik (Canonical RBAC)

| `canonical_role` | **RAHMA** (`:3456`) | **PRESTON** (`:3000`) | **DERBY** (`:3001`) |
| :--- | :--- | :--- | :--- |
| `SYSTEM_ADMIN` | `CPMD_ADMIN` | `ADMIN` | `SUPER_ADMIN` |
| `EXECUTIVE_BOD` | `EXECUTIVE` | `HR_MANAGER` | `HC_ADMIN` |
| `HC_OFFICER` | `DIV_LEADER` (`HCGA`) | `HRD` / `HR_MANAGER` | `HC_ADMIN` |
| `DIVISION_MENTOR` | `DIV_LEADER` | `MENTOR` | `MENTOR` |
| `DIV_STAFF` | `DIV_LEADER` | `EMPLOYEE` | `DIV_STAFF` |
| `INTERN` | `INTERN_READONLY` | `INTERN` | `INTERN` |

---

## 4. Menjalankan & Pengujian

```bash
# Migrasi & Seed Database (PostgreSQL 18: stafford_sso)
npm run db:migrate
npm run db:seed

# Development & Production
npm run dev          # http://localhost:3002
npm run build
npm run start

# Verifikasi Kualitas & Manual PDF
npm run typecheck
npm test
npm run docs:pdf
```

> Untuk panduan pengguna lengkap dalam format PDF, lihat [docs-manual/User-Manual.pdf](docs-manual/User-Manual.pdf) (dihasilkan dari [docs-manual/manual.html](docs-manual/manual.html)).
# stafford-sso
