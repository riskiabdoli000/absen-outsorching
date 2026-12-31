# Product Requirements Document (PRD)
## Fitur Penambahan Role Eksekutif (Monitoring & Approval Izin) serta CRUD Akun Eksekutif di Data Master

- **Versi Dokumen:** 1.0
- **Tanggal:** 31 Desember 2026
- **Status:** Disetujui & Siap Eksekusi
- **Target Pengguna:** Eksekutif/Pimpinan (`/admin`, `/admin/absensi`, `/admin/logbook`, `/admin/izin`, `/admin/pengaturan`) & Administrator (`/admin/eksekutif`)
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Prisma ORM, MySQL

---

## 1. Latar Belakang & Tujuan

Sistem Kito Hadir (Monitoring Absensi Tenaga Alih Daya BBPOM di Palembang) sebelumnya hanya memiliki 2 role: `ADMIN` (mengelola seluruh master data, konfigurasi sistem, koreksi absensi, dan laporan) dan `OUTSOURCING` (karyawan lapangan pengguna aplikasi mobile PWA).

Untuk kebutuhan pemantauan oleh unsur pimpinan/pengawas tanpa membuka akses pengaturan konfigurasi atau data master sistem, ditambahkan role baru bernama **`EKSEKUTIF`** dengan tujuan:
1. Memberikan akses khusus bagi **Eksekutif** untuk memantau **Dashboard**, **Monitoring Absensi** (termasuk **Unduh Excel & PDF**), **Logbook Harian**, melakukan **Approval Izin (Setujui/Tolak)**, serta mengelola **Pengaturan Akun**-nya sendiri.
2. Melindungi seluruh menu **Data Master**, **Laporan Bulanan**, serta aksi modifikasi absensi (`Input Manual`, `Rekap ALPHA`, `Izinkan Pulang Luar`, `Hapus Catatan Absensi`) agar tetap hanya dapat dilakukan oleh **`ADMIN`**.
3. Menyediakan halaman CRUD **Akun Eksekutif** (`/admin/eksekutif`) di dalam dropdown **Data Master** agar **`ADMIN`** dapat menambah, mengubah, mengaktifkan/menonaktifkan, mereset kata sandi, dan menghapus akun Eksekutif.

---

## 2. Matriks Hak Akses (`ADMIN` vs `EKSEKUTIF`)

| Menu / Fitur | `ADMIN` | `EKSEKUTIF` |
| :--- | :---: | :---: |
| **Dashboard** (`/admin`) | Penuh | Penuh (Pantau KPI, Grafik, Ranking, Belum Absen) |
| **Monitoring Absensi** (`/admin/absensi`) | Penuh | Lihat tabel, detail GPS/foto, filter, & **Unduh Excel/PDF** |
| — Aksi Tulis Absensi (`Input Manual`, `Rekap ALPHA`, `Izinkan Pulang Luar`, `Hapus`) | Diizinkan | **Disembunyikan & Diblokir di API** |
| **Logbook Harian** (`/admin/logbook`) | Penuh | Lihat tabel, detail pekerjaan, & foto lampiran |
| **Data Karyawan** (`/admin/karyawan`) | Penuh | **Hanya Lihat** (Daftar, filter, & status perangkat; tanpa tambah/edit/hapus) |
| **Approval Izin** (`/admin/izin`) | Penuh | Lihat daftar & **Setujui / Tolak pengajuan izin** |
| **Log Aktivitas** (`/admin/aktivitas`) | Penuh | Lihat riwayat login, logout, & approval izin Admin/Eksekutif |
| **Pengaturan Akun** (`/admin/pengaturan`) | Akun sendiri | Akun sendiri (Edit profil & ganti kata sandi) |
| **Laporan Bulanan** (`/admin/laporan`) | Penuh | **Tidak Ada di Sidebar & Diredirect** |
| **Data Master Lainnya** (`/admin/lokasi`, `/admin/shift`, `/admin/tampilan`, `/admin/eksekutif`) | Penuh | **Tidak Ada di Sidebar & Diredirect** |

---

## 3. Spesifikasi Fungsional

### 3.1 Autentikasi & Routing (`EKSEKUTIF`)
- Login dilakukan pada halaman `/login` yang sama menggunakan **NIK/Username atau Email** dan kata sandi (tanpa penguncian device/PWA seperti karyawan outsourcing).
- Setelah berhasil login, `EKSEKUTIF` otomatis diarahkan ke `/admin`.
- Middleware/proxy (`src/proxy.ts`) mengizinkan `EKSEKUTIF` hanya pada:
  - `/admin`
  - `/admin/absensi`
  - `/admin/logbook`
  - `/admin/karyawan` (hanya lihat)
  - `/admin/izin`
  - `/admin/aktivitas`
  - `/admin/pengaturan`
- Apabila `EKSEKUTIF` mencoba mengakses route `/admin/*` lainnya atau `/m/*`, sistem langsung mengalihkan ke `/admin`.

### 3.2 Penyesuaian API Guard (`src/lib/admin-guard.ts`)
- `requireAdmin()`: tetap ketat hanya untuk `role === "ADMIN"` (digunakan pada semua endpoint Data Master, CRUD Eksekutif, Laporan Bulanan, Input/Edit/Hapus/Mark-Alpha Absensi).
- `requireAdminOrEksekutif()`: mengizinkan `role === "ADMIN" || role === "EKSEKUTIF"`, diterapkan pada:
  - `GET /api/admin/overview`
  - `GET /api/admin/attendances` (sedangkan `POST` tetap `requireAdmin()`)
  - `GET /api/admin/attendances/export`
  - `GET /api/admin/logbooks`
  - `GET /api/admin/leaves` & `PATCH /api/admin/leaves/[id]`
  - `GET /api/admin/positions` (untuk opsi dropdown filter jabatan; `POST` tetap `requireAdmin()`)
  - `GET` & `PATCH /api/admin/profile`
  - `GET /api/uploads/[...path]` (akses foto bukti absensi, logbook, dan lampiran izin)

### 3.3 Penyesuaian Antarmuka Sidebar & Halaman Monitoring
- **Sidebar (`src/app/admin/layout.tsx`)**:
  - Jika login sebagai `EKSEKUTIF`, menu yang tampil hanya: Dashboard, Monitoring Absensi, Logbook Harian, Approval Izin, dan Pengaturan.
  - Badge peran pada header & footer sidebar menampilkan status **Eksekutif** / **Mode Eksekutif (Pantau)**.
- **Monitoring Absensi (`src/app/admin/absensi/page.tsx`)**:
  - Menyembunyikan tombol `+ Input Manual`, tombol `Tandai ... Belum Absen ke ALPHA`, tombol `Izinkan/Cabut Izin Pulang Luar`, dan tombol `Hapus Catatan Absensi` bagi `EKSEKUTIF`.
  - Tidak memanggil endpoint khusus `ADMIN` (`/api/admin/users` maupun `/api/admin/attendances/mark-alpha`) saat dibuka oleh `EKSEKUTIF`.
  - Tetap menampilkan tombol **Unduh Excel (.xlsx)**, **Unduh PDF (.pdf)**, filter, dan modal **Detail GPS**.
- **Approval Izin (`src/app/admin/izin/page.tsx`)**:
  - `EKSEKUTIF` dapat memantau pengajuan dan melakukan aksi **Setujui / Tolak** (pencatat keputusan `reviewedBy` otomatis menyimpan nama akun Eksekutif yang memproses).

### 3.4 CRUD Akun Eksekutif di Data Master (`ADMIN` Only)
- Menu baru **Akun Eksekutif** (`/admin/eksekutif`) ditambahkan di dalam dropdown **Data Master** pada sidebar Admin.
- Endpoint API:
  - `GET /api/admin/executives`: daftar seluruh akun `role: "EKSEKUTIF"` beserta pencarian & filter status aktif/nonaktif.
  - `POST /api/admin/executives`: membuat akun baru dengan `role: "EKSEKUTIF"` (NIP/Username login, Nama Lengkap, Jenis Kelamin, Email, No. HP, Instansi/Unit Kerja, dan Kata Sandi).
  - `PATCH /api/admin/executives/[id]`: memperbarui data akun, mengubah status aktif/nonaktif, serta reset kata sandi.
  - `DELETE /api/admin/executives/[id]`: menghapus akun Eksekutif (dengan pembersihan aman relasi jika perlu).

---

## 4. Rancangan Skema Database (`prisma/schema.prisma`)

```prisma
enum Role {
  ADMIN
  OUTSOURCING
  EKSEKUTIF
}
```
Tidak diperlukan tabel tambahan karena akun Eksekutif menggunakan model `User` dengan `role = EKSEKUTIF` (tanpa relasi `positionId`, `siteId`, `shiftId`, dan tanpa device binding).
