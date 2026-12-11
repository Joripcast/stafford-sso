/**
 * STAFFORD User Manual PDF Generator
 * Generates docs-manual/User-Manual.pdf from docs-manual/manual.html using Playwright Chromium (when installed)
 */

const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const outDir = path.resolve(__dirname);
  const htmlPath = path.join(outDir, 'manual.html');
  const pdfPath = path.join(outDir, 'User-Manual.pdf');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Stafford — Panduan Pengguna Resmi PT GSI</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { font-family: 'Figtree', system-ui, sans-serif; color: #0F172A; line-height: 1.55; }
    h1 { color: #4338CA; border-bottom: 3px solid #4338CA; padding-bottom: 8px; }
    h2 { color: #1E293B; margin-top: 20px; }
    h3 { color: #334155; margin-top: 14px; }
    code { font-family: 'IBM Plex Mono', monospace; background: #F1F5F9; padding: 2px 5px; border-radius: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
    th { background: #EEF2FF; color: #4338CA; }
    .callout { background: #EEF2FF; border-left: 4px solid #4338CA; padding: 10px 14px; margin: 12px 0; border-radius: 6px; font-size: 13px; }
  </style>
</head>
<body>
  <h1>Stafford — Panduan Pengguna Resmi (PT GSI)</h1>
  <p><strong>Single Token Access For Fleet Operations &amp; Role Directory</strong> (Port <code>:3002</code>)</p>
  <h2>1. Arsitektur Armada GSI</h2>
  <ul>
    <li><strong>Stafford (:3002)</strong> — Central IdP, SSO Portal, Canonical Role Directory &amp; Fleet Launcher</li>
    <li><strong>Rahma (:3456)</strong> — Corporate KPI Governance &amp; Mitigasi PICA</li>
    <li><strong>Preston (:3000)</strong> — Rekrutmen, Kontrak &amp; Kanban Tugas</li>
    <li><strong>Derby (:3001)</strong> — Knowledge Repository &amp; Exit-Handover Gate</li>
  </ul>
  <h2>2. Tata Cara Login, Signup / Aktivasi &amp; Dashboard</h2>
  <h3>2.1 Login SSO Terpusat</h3>
  <ol>
    <li>Buka <code>http://localhost:3002</code> (atau klik tombol <strong>Masuk dengan STAFFORD (GSI Single Sign-On)</strong> dari Rahma, Preston, atau Derby).</li>
    <li>Pada kartu <strong>Masuk SSO</strong>, masukkan Email Korporat (<code>@gsi.co.id</code>) dan Kata Sandi tunggal Anda.</li>
    <li>Sistem mendukung verifikasi ganda (<code>scryptSync</code> &amp; <code>bcryptjs</code>). Setelah berhasil, Anda langsung masuk ke <strong>Dashboard Stafford</strong> atau diarahkan ke aplikasi tujuan via token SSO berumur 60 detik.</li>
  </ol>
  <h3>2.2 Pendaftaran Akun Baru (Signup) &amp; Aktivasi OTP</h3>
  <ol>
    <li><strong>Pembuatan Akun oleh Admin / HC:</strong> Pengguna baru didaftarkan oleh <code>SYSTEM_ADMIN</code> atau <code>HC_OFFICER</code> melalui menu <strong>Role Directory</strong> (<code>/directory</code>). Stafford otomatis menyinkronkan identitas ke Rahma, Preston, dan Derby.</li>
    <li><strong>Aktivasi / Reset Kata Sandi Mandiri:</strong> Pada halaman utama <code>/</code>, pilih tab <strong>Aktivasi / Reset OTP</strong>, masukkan email terdaftar, klik <strong>Kirim OTP</strong>, lalu masukkan kode OTP 6-digit dan kata sandi baru (min. 8 karakter).</li>
  </ol>
  <h3>2.3 Dashboard Setelah Login</h3>
  <p>Setelah masuk, menu dashboard muncul otomatis bersama widget <strong>Greeting sesuai jam</strong> (<em>Selamat Pagi/Siang/Sore/Malam</em>), <strong>Hari dan Tanggal</strong>, <strong>Jam Digital</strong>, serta <strong>Jam Analog</strong> dekoratif, diikuti kartu <strong>GSI Fleet Launcher</strong> untuk berpindah ke Rahma, Preston, dan Derby dengan 1 klik.</p>
  <div class="callout">
    <strong>Pintasan Keyboard:</strong> Tekan <code>Ctrl+K</code> (atau <code>⌘K</code>) untuk membuka <em>Command Palette</em> dan <code>Alt+Shift+G</code> untuk membuka <em>GSI Fleet App Switcher</em>.
  </div>
  <h2>3. Matriks Peran Kanonik (Canonical RBAC)</h2>
  <table>
    <thead><tr><th>Canonical Role</th><th>RAHMA</th><th>PRESTON</th><th>DERBY</th></tr></thead>
    <tbody>
      <tr><td><code>SYSTEM_ADMIN</code></td><td>CPMD_ADMIN</td><td>ADMIN</td><td>SUPER_ADMIN</td></tr>
      <tr><td><code>EXECUTIVE_BOD</code></td><td>EXECUTIVE</td><td>HR_MANAGER</td><td>HC_ADMIN</td></tr>
      <tr><td><code>HC_OFFICER</code></td><td>DIV_LEADER (HCGA)</td><td>HRD / HR_MANAGER</td><td>HC_ADMIN</td></tr>
      <tr><td><code>DIVISION_MENTOR</code></td><td>DIV_LEADER</td><td>MENTOR</td><td>MENTOR</td></tr>
      <tr><td><code>DIV_STAFF</code></td><td>DIV_LEADER</td><td>EMPLOYEE</td><td>DIV_STAFF</td></tr>
      <tr><td><code>INTERN</code></td><td>INTERN_READONLY</td><td>INTERN</td><td>INTERN</td></tr>
    </tbody>
  </table>
</body>
</html>`;

  fs.writeFileSync(htmlPath, html, 'utf8');
  console.log(`Generated ${htmlPath}`);

  try {
    const { chromium } = require('playwright-core');
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
    await browser.close();
    console.log(`Generated ${pdfPath}`);
  } catch {
    console.log('Playwright Chromium tidak tersedia; manual.html tetap dihasilkan.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
