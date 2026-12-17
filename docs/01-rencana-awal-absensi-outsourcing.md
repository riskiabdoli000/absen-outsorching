# Rencana Pengembangan Aplikasi Absensi Outsourcing

Dokumen ini berisi rencana arsitektur, struktur database, desain alur & antarmuka, serta tahapan implementasi sistem **Absensi Outsourcing** menggunakan **Next.js (App Router)**, **Prisma ORM**, dan **MySQL (phpMyAdmin)**.

---

## 1. Gambaran Umum & Tech Stack

| Komponen | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Framework Fullstack** | Next.js (App Router, TypeScript) | Frontend + REST API Route Handlers dalam satu project |
| **Styling & UI** | Tailwind CSS + Lucide Icons | Responsif; layout terpisah khusus Mobile Web App (Outsourcing) & Desktop Web (Admin) |
| **Database** | MySQL | Dikelola via phpMyAdmin (XAMPP / Laragon / MySQL lokal) |
| **ORM** | Prisma ORM | Schema management, migrasi tabel otomatis ke MySQL, dan type-safe queries |
| **Autentikasi** | HTTP-only Cookie (JWT `jose`) + `bcryptjs` | Login aman dengan proteksi route berbasis role (`OUTSOURCING` & `ADMIN`) |
| **Kamera & Lokasi** | Web Camera API (`getUserMedia`) & Geolocation API | Selfie absen langsung dari kamera HP + validasi jarak radius (Haversine formula) |
| **Penyimpanan File** | Local Storage (`public/uploads/`) | Menyimpan foto selfie absen & lampiran surat izin/sakit |

---

## 2. Arsitektur Route & Pemisahan Layout

```mermaid
flowchart TD
    A["/ (Halaman Awal / Redirect)"] --> B["/login (Login Terpadu)"]
    B -->|Role: OUTSOURCING| C["/m/* (Mobile Web App Layout)"]
    B -->|Role: ADMIN| D["/admin/* (Desktop Web Layout)"]

    subgraph Mobile["Mobile Web App (Max-width 430px + Bottom Nav)"]
        C --> M1["/m (Dashboard / Beranda)"]
        C --> M2["/m/absen (Check-In & Check-Out + Kamera + GPS)"]
        C --> M3["/m/riwayat (Riwayat Kehadiran)"]
        C --> M4["/m/izin (Pengajuan Izin / Sakit / Cuti)"]
        C --> M5["/m/profil (Jadwal Shift, Info Penempatan, Ubah Password)"]
    end

    subgraph Desktop["Web Admin Dashboard (Sidebar + Full Width)"]
        D --> A1["/admin (Ringkasan & Statistik Harian)"]
        D --> A2["/admin/absensi (Monitoring, Foto, Peta Lokasi, Export CSV/Excel)"]
        D --> A3["/admin/karyawan (CRUD Data Outsourcing & Import)"]
        D --> A4["/admin/lokasi (CRUD Client Site & Radius Geofencing)"]
        D --> A5["/admin/shift (CRUD Jam Kerja, Jabatan & Jadwal Shift)"]
        D --> A6["/admin/izin (Approval Izin / Sakit / Cuti)"]
        D --> A7["/admin/laporan (Rekap Bulanan per Karyawan & Site)"]
    end
```

---

## 3. Desain Database (MySQL via Prisma)

Berikut struktur tabel utama yang akan di-generate ke MySQL melalui `prisma migrate`:

### A. `users`
Menyimpan akun Admin dan Karyawan Outsourcing (disesuaikan dengan struktur data BBPOM Palembang).
- `id` (Int, PK, Auto Increment)
- `nik` (String, Unique, `VARCHAR(20)`) — NIK KTP 16 digit (digunakan sebagai kredensial login utama karyawan)
- `name` (String) — Nama lengkap beserta gelar (misal: `Winda Ayu Pratiwi, A.Md.`)
- `gender` (Enum: `LAKI_LAKI`, `PEREMPUAN`, Nullable untuk Admin) — Sesuai kolom *Jenis Kelamin*
- `email` (String, Unique, Nullable) — Alamat email (dapat juga dipakai untuk login)
- `phone` (String, Nullable) — No. HP/WhatsApp (opsional)
- `passwordHash` (String)
- `role` (Enum: `ADMIN`, `OUTSOURCING`)
- `positionId` (Int, FK -> `positions.id`, Nullable untuk Admin) — Relasi ke master jabatan
- `companyName` (String, Nullable) — Nama perusahaan outsourcing (misal: `Dapensi Trio Usaha`)
- `siteId` (Int, FK -> `sites.id`, Nullable) — Lokasi penempatan (misal: `BBPOM Palembang`)
- `shiftId` (Int, FK -> `shifts.id`, Nullable) — Shift kerja karyawan
- `isActive` (Boolean, default `true`)
- `createdAt`, `updatedAt`

### B. `positions` (Master Jabatan)
Memisahkan jabatan ke tabel master agar terstandar, mudah difilter di laporan/monitoring, dan fleksibel jika ada penambahan jabatan baru.
- `id` (Int, PK, Auto Increment)
- `name` (String, Unique) — Data awal: `Front Office`, `Cleaning Service`, `Driver`, `Security`
- `allowOutsideRadius` (Boolean, default `false`) — Pengaturan fleksibilitas radius per jabatan (misal: `Driver` bisa diizinkan absen di luar radius dengan catatan tugas luar)
- `description` (String, Nullable)
- `createdAt`, `updatedAt`

### C. `sites`
Menyimpan data lokasi penempatan (kantor/proyek klien) beserta koordinat geofencing.
- `id` (Int, PK)
- `name` (String) — Nama lokasi/instansi (misal: `BBPOM Palembang`)
- `clientName` (String) — Nama instansi/perusahaan klien
- `address` (String)
- `latitude` (Float)
- `longitude` (Float)
- `radiusMeters` (Int, default `100`) — Batas jarak maksimal absen dalam meter
- `isActive` (Boolean, default `true`)
- `createdAt`, `updatedAt`

### D. `shifts`
Menyimpan master jam kerja / shift.
- `id` (Int, PK)
- `name` (String) — Misal: `"Reguler"`, `"Shift Pagi"`, `"Shift Siang"`, `"Shift Malam"`
- `startTime` (String) — Format `"08:00"`
- `endTime` (String) — Format `"17:00"`
- `lateToleranceMinutes` (Int, default `15`) — Toleransi keterlambatan
- `createdAt`, `updatedAt`

### E. `attendances`
Menyimpan catatan absensi harian (check-in & check-out).
- `id` (Int, PK)
- `userId` (Int, FK -> `users.id`)
- `siteId` (Int, FK -> `sites.id`)
- `shiftId` (Int, FK -> `shifts.id`, Nullable)
- `date` (DateTime / Date) — Tanggal absen (unik per `userId + date`)
- `checkInTime` (DateTime, Nullable)
- `checkOutTime` (DateTime, Nullable)
- `checkInLat`, `checkInLng` (Float, Nullable)
- `checkOutLat`, `checkOutLng` (Float, Nullable)
- `checkInDistance` (Int, Nullable) — Jarak dalam meter saat check-in
- `checkOutDistance` (Int, Nullable) — Jarak dalam meter saat check-out
- `isOutsideRadius` (Boolean, default `false`) — Penanda jika absen dilakukan di luar radius site
- `checkInPhoto` (String, Nullable) — Path file foto selfie masuk
- `checkOutPhoto` (String, Nullable) — Path file foto selfie pulang
- `status` (Enum: `HADIR`, `TERLAMBAT`, `IZIN`, `SAKIT`, `CUTI`, `ALPHA`)
- `notes` (Text, Nullable) — Catatan karyawan atau admin
- `isManualCorrection` (Boolean, default `false`)
- `createdAt`, `updatedAt`

### F. `leave_requests`
Menyimpan pengajuan izin, sakit, atau cuti dari karyawan outsourcing.
- `id` (Int, PK)
- `userId` (Int, FK -> `users.id`)
- `type` (Enum: `IZIN`, `SAKIT`, `CUTI`)
- `startDate` (DateTime)
- `endDate` (DateTime)
- `reason` (Text)
- `attachmentUrl` (String, Nullable) — Bukti surat dokter / foto
- `status` (Enum: `PENDING`, `APPROVED`, `REJECTED`)
- `reviewedById` (Int, FK -> `users.id`, Nullable)
- `reviewNote` (Text, Nullable)
- `reviewedAt` (DateTime, Nullable)
- `createdAt`, `updatedAt`

---

## 4. Rincian Fitur Lengkap

### Bagian 1: Mobile Web App — User Outsourcing (`/m/*`)
Dirancang dengan pendekatan **mobile-first** (tampilan penuh di layar HP dan terpusat rapi di layar desktop seperti native app dengan **Bottom Navigation Bar**):

1. **Halaman Login (`/login`)**
   - Input NIK atau Email + Password, toggle lihat password.
   - Validasi akun aktif/nonaktif dan pesan error yang informatif.
   - Auto-redirect sesuai role ke `/m` (Outsourcing) atau `/admin` (Admin).
2. **Beranda / Dashboard Mobile (`/m`)**
   - Header profil ringkas (nama, jabatan, nama site penempatan).
   - Jam digital real-time & tanggal hari ini.
   - Kartu Status Shift & Kehadiran Hari Ini (belum absen / sudah check-in jam berapa / sudah selesai check-out).
   - Tombol aksi cepat **Absen Masuk / Absen Pulang**.
   - Ringkasan statistik bulan ini (Hadir, Terlambat, Izin/Cuti).
3. **Halaman Absen (`/m/absen`)**
   - Pengecekan GPS otomatis + kalkulasi jarak ke lokasi `Site` penempatan (indikator *Dalam Radius* hijau atau *Di Luar Radius* merah).
   - Live Camera Preview (kamera depan) untuk foto selfie dengan tombol ambil foto & ulangi foto.
   - Input catatan opsional (misal alasan lembur atau tugas luar).
   - Submit Check-In (status otomatis `HADIR` atau `TERLAMBAT` berdasarkan jam shift + toleransi) dan Check-Out.
4. **Halaman Riwayat Absensi (`/m/riwayat`)**
   - Filter berdasarkan bulan & tahun.
   - Daftar riwayat harian dengan badge status (`Hadir`, `Terlambat`, `Izin`, `Sakit`, `Cuti`).
   - Modal/drawer detail: melihat jam masuk & pulang, durasi kerja, jarak GPS, dan foto selfie.
5. **Halaman Pengajuan Izin / Sakit / Cuti (`/m/izin`)**
   - Form pengajuan (jenis, tanggal mulai & selesai, alasan, upload foto bukti/surat dokter).
   - Daftar riwayat pengajuan beserta status persetujuan (`Pending`, `Disetujui`, `Ditolak` + catatan admin).
6. **Halaman Profil & Jadwal (`/m/profil`)**
   - Informasi lengkap karyawan (NIK, nama, jenis kelamin, jabatan, nama perusahaan outsourcing, lokasi penempatan, koordinat & radius site).
   - Jadwal shift yang berlaku.
   - Fitur Ganti Password & Logout.

---

### Bagian 2: Web Dashboard — User Admin (`/admin/*`)
Dirancang untuk **layar desktop** (sidebar navigasi di kiri, area kerja luas dengan tabel, kartu KPI, dan modal/drawer detail):

1. **Dashboard Overview (`/admin`)**
   - Kartu statistik hari ini: Total Karyawan Aktif, Hadir Tepat Waktu, Terlambat, Izin/Sakit/Cuti, Belum Absen, Pengajuan Pending.
   - Aktivitas absensi masuk/pulang terbaru hari ini secara real-time.
   - Ringkasan kehadiran per Site Penempatan.
2. **Monitoring & Data Absensi (`/admin/absensi`)**
   - Filter tanggal (harian / rentang tanggal), site penempatan, **jabatan** (`Front Office`, `Cleaning Service`, `Driver`, `Security`), status kehadiran, dan pencarian nama/NIK.
   - Detail foto selfie masuk & pulang, koordinat GPS (dengan tautan cepat buka Google Maps).
   - Fitur koreksi/input absensi manual oleh admin.
   - Export data absensi ke format CSV/Excel.
3. **Manajemen Karyawan Outsourcing (`/admin/karyawan`)**
   - Tambah, edit, nonaktifkan/hapus karyawan (beserta NIK, Jenis Kelamin, Jabatan, Perusahaan Outsourcing, Email).
   - Filter karyawan berdasarkan jabatan (`Front Office`, `Cleaning Service`, `Driver`, `Security`).
   - Pengaturan penempatan `Site` dan `Shift` masing-masing karyawan.
   - Reset password karyawan & fitur Import/Export data karyawan.
4. **Manajemen Lokasi / Client Site (`/admin/lokasi`)**
   - Tambah, edit, dan atur koordinat `latitude`, `longitude`, serta `radiusMeters` geofencing untuk setiap lokasi kerja klien.
5. **Manajemen Jabatan & Shift Kerja (`/admin/shift`)**
   - Kelola master **Jabatan** (termasuk opsi `allowOutsideRadius` misal khusus untuk `Driver`).
   - Tambah, edit jam masuk, jam pulang, dan batas toleransi keterlambatan (menit) untuk tiap shift.
6. **Approval Izin / Sakit / Cuti (`/admin/izin`)**
   - Daftar seluruh pengajuan dengan filter status (`Pending`, `Approved`, `Rejected`).
   - Pratinjau lampiran bukti surat izin/sakit.
   - Aksi Setujui / Tolak beserta catatan admin (jika disetujui, otomatis mengisi data absensi pada rentang tanggal terkait agar rekap akurat).
7. **Laporan Rekap Bulanan (`/admin/laporan`)**
   - Tabel rekapitulasi per karyawan dalam 1 bulan (Total Hadir, Terlambat, Izin, Sakit, Cuti, Alpha, Total Jam Kerja).
   - Filter per Site Penempatan, **Jabatan**, & Bulan, siap export untuk kebutuhan payroll/invoice klien.

---

## 5. Tahapan Implementasi

1. **Tahap 1 — Setup Project & Database MySQL**
   - Inisialisasi Next.js (App Router, TypeScript, Tailwind CSS) di `c:\absensi-outsorching`.
   - Instalasi dependensi (`prisma`, `@prisma/client`, `bcryptjs`, `jose`, `lucide-react`).
   - Konfigurasi `.env` (`DATABASE_URL` MySQL) dan pembuatan `prisma/schema.prisma`.
   - Menjalankan migrasi ke MySQL + script `seed.ts` (membuat akun Admin default, Site **BBPOM Palembang**, 4 Jabatan awal (`Front Office`, `Cleaning Service`, `Driver`, `Security`), Shift kerja, dan **18 data karyawan PT Dapensi Trio Usaha** sesuai daftar yang diberikan).
2. **Tahap 2 — Autentikasi & Middleware**
   - Implementasi API `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`.
   - Implementasi proteksi route di middleware agar role `OUTSOURCING` hanya bisa mengakses `/m/*` dan `ADMIN` ke `/admin/*`.
   - Pembuatan halaman `/login`.
3. **Tahap 3 — Backend API Core**
   - API Karyawan, Site, Shift (CRUD Admin).
   - API Absensi (Check-In/Check-Out dengan kalkulasi jarak Haversine & upload foto selfie, serta list/koreksi Admin).
   - API Pengajuan Izin/Sakit/Cuti & Approval Admin.
   - API Dashboard Stats & Rekap Laporan Bulanan.
4. **Tahap 4 — Frontend Mobile Web App (`/m/*`)**
   - Layout Mobile Shell (max-width mobile container + sticky header + bottom navigation bar).
   - Implementasi halaman Beranda, Absen (kamera + GPS geofencing), Riwayat, Izin, dan Profil.
5. **Tahap 5 — Frontend Web Dashboard Admin (`/admin/*`)**
   - Layout Admin Desktop (Sidebar + Topbar).
   - Implementasi semua halaman manajemen, approval, monitoring foto/lokasi, dan export laporan.
6. **Tahap 6 — Verifikasi & Pengujian**
   - Verifikasi build TypeScript & Next.js (`npm run build`).
   - Pengujian fungsional end-to-end (Login Admin & Outsourcing, CRUD Site/Karyawan, Absen dengan GPS & Kamera, Pengajuan & Approval Izin, Export Rekap).

---

## 6. Prasyarat Lingkungan Lokal (MySQL & phpMyAdmin)

Sebelum tahap implementasi dimulai, pastikan:
1. Service **MySQL** lokal (misal dari XAMPP / Laragon / MySQL Server) sedang berjalan.
2. Tersedia database kosong di phpMyAdmin (misal bernama `absensi_outsourcing`) atau user MySQL memiliki hak untuk membuat database baru saat migrasi Prisma dijalankan.

---

## 7. Keputusan Final Sebelum Implementasi
- **Perbaikan Email Data Awal:** Email baris 3 (`Meldiana`) dinormalisasi menjadi `meldianareif@gmail.com`.
- **Koneksi Database:** `mysql://root:@localhost:3306/absensi_outsourcing`.
- **Kebijakan Radius:** Semua jabatan (termasuk `Driver`) wajib berada di dalam radius lokasi penempatan (`allowOutsideRadius = false`).
- **Shift Security:** Tersedia `Security Shift Pagi` (`07:00 - 19:00`) dan `Security Shift Malam` (`19:00 - 07:00`, mendukung shift lintas hari/`isOvernight`).
