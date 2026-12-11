# Dispensasi Santri — PP Nurus Salam (React + Vite + Vercel + Supabase)

Aplikasi manajemen perizinan dan dispensasi santri Pondok Pesantren Nurus Salam menggunakan **React + Vite + TypeScript + Tailwind CSS**, Serverless Functions (**Vercel `/api/*` & Express `server.ts`**), dan backend **Supabase (PostgreSQL + Row Level Security + Auth + Realtime)**.

## 1. Persiapan Database di Supabase

1. Buka [supabase.com](https://supabase.com), login, lalu buat proyek baru (**New Project**).
2. Masuk ke menu **SQL Editor** → **New Query**.
3. Salin seluruh isi file `supabase/schema.sql` ke SQL Editor, lalu klik **Run**.
   - File ini membuat tabel `app_users`, `app_settings`, `staff_invites`, `santri`, dan `dispensasi` lengkap dengan aturan keamanan **Row Level Security (RLS)**.
4. Pastikan provider **Email** di **Authentication → Providers** dalam keadaan aktif (aktif secara default di Supabase). Tidak perlu mengaktifkan Google OAuth.

## 2. Jalankan Secara Lokal

1. Salin file `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
2. Isi variabel berikut dari **Supabase Dashboard → Project Settings → API**:
   - `VITE_SUPABASE_URL` (Project URL)
   - `VITE_SUPABASE_ANON_KEY` (anon public key)
   - `SUPABASE_URL` (Project URL yang sama)
   - `SUPABASE_SERVICE_ROLE_KEY` (service_role secret key — **hanya di server, jangan pakai awalan `VITE_`**)
   - `ADMIN_PASSWORD` *(opsional)*: isi password admin yang Anda inginkan. Jika dikosongkan, aplikasi akan otomatis menampilkan layar **Buat Password Admin Pertama Kali** saat Anda membuka tab **Masuk Admin** untuk pertama kali.
3. Install dependencies & jalankan server lokal:
   ```bash
   npm install
   npm run dev
   ```

## 3. Upload ke GitHub & Deploy di Vercel

1. Download proyek ini sebagai ZIP, ekstrak, lalu upload ke repository GitHub Anda (file `.env` otomatis diabaikan oleh `.gitignore`).
2. Buka [vercel.com](https://vercel.com), klik **Add New Project**, lalu pilih repository GitHub Anda.
3. Di menu **Environment Variables** Vercel, masukkan 4–5 variabel berikut:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD` *(opsional — jika tidak diisi, admin pertama bisa langsung membuat password di halaman login)*
4. Klik **Deploy** (Vercel otomatis menjalankan `npm run build`, menyajikan `dist/`, dan mengaktifkan fungsi API di folder `api/`).

## Fitur Utama

- **Login Admin Sederhana dengan Password**: Admin masuk cukup menggunakan **Password Admin** (tanpa perlu setup Google OAuth).
- **Daftar & Login Pendamping**: Staf/pendamping baru mendaftar dengan Email, Password, dan Nama Lengkap, lalu Admin menyetujui atau mengatur perannya di menu **Akun & Admin**.
- **Form Pengajuan Dispensasi**: Nomor surat angka otomatis (`YYYYMMDDNNN`), filter kelas & santri dinamis, alasan sakit & seragam (termasuk kombinasi baju + celana), dan cetak struk termal.
- **Import Data Santri Excel**: Admin dapat mengunggah daftar santri secara massal dari file `.xlsx` / `.csv`.
