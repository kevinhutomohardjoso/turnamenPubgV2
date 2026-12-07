# Portal Rekap & Monitoring Turnamen PUBG Mobile (VINNART x JBR Squad)

Versi Next.js App Router yang siap di-deploy ke **Vercel** dan terhubung langsung ke **Google Sheets** melalui Google Sheets API v4 (tanpa Google Apps Script).

## Fitur & Perbaikan Utama

- **Sinkron Real-Time Antar Device**: Seluruh pembacaan dan penulisan data berjalan melalui endpoint server `/api/rpc` dengan `no-store` menuju Google Sheets (atau penyimpanan bersama `.data/db.json` saat mode lokal).
- **Restore Database Bersih & Permanen**: Proses restore otomatis menghapus seluruh data lama di 7 sheet (`Settings`, `Admins`, `Teams`, `Matches`, `MatchDetails`, `PlayerStats`, `Penalties`) dan menggantinya penuh dengan isi file backup.
- **Auto-Logout Saat Refresh**: Sesi admin disimpan hanya di memori browser selama tab terbuka. Setiap kali halaman di-refresh, akses otomatis kembali ke layar pemilihan mode.
- **QRIS Barcode Murni**: Gambar donasi pada modal QRIS menampilkan potongan kode QR saja (`/qris-barcode.png`), bukan poster penuh.

## Menghubungkan Google Sheets di Vercel

Agar seluruh perangkat memakai Google Spreadsheet yang sama secara real-time:

1. Buka [Google Cloud Console](https://console.cloud.google.com/), pilih atau buat project, lalu aktifkan **Google Sheets API**.
2. Masuk ke **IAM & Admin > Service Accounts**, buat Service Account baru, lalu buat key berformat **JSON**.
3. Buka Google Spreadsheet Anda, klik **Bagikan (Share)**, lalu tambahkan alamat email Service Account (`client_email` dari file JSON) sebagai **Editor**.
4. Di **Vercel Dashboard > Project Settings > Environment Variables**, tambahkan variabel berikut:
   - `GOOGLE_SPREADSHEET_ID`: ID Spreadsheet dari URL (`https://docs.google.com/spreadsheets/d/<ID_INI>/edit`).
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: Tempel seluruh isi file JSON Service Account dalam 1 baris (atau isi terpisah `GOOGLE_SERVICE_ACCOUNT_EMAIL` dan `GOOGLE_PRIVATE_KEY`).
   - `ADMIN_SESSION_SECRET`: String acak panjang untuk penandatanganan token sesi admin.
5. Lakukan **Redeploy** di Vercel. Cek panel **Pengaturan Admin > Status & Akses** untuk memastikan status sudah bertuliskan **Google Sheets Live**.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Untuk verifikasi build produksi:

```bash
npm test
npm run build
npm run start
```
