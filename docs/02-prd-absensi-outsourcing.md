# Product Requirements Document (PRD)
## Sistem Absensi Outsourcing — PT Dapensi Trio Usaha (BBPOM Palembang)

- **Versi Dokumen:** 1.0
- **Tanggal:** 17 Desember 2026
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Prisma ORM, MySQL (phpMyAdmin)
- **Port Layanan:** `3001` (`http://localhost:3001`)

---

## 1. Ringkasan Eksekutif & Tujuan Produk

Aplikasi **Absensi Outsourcing** dirancang untuk mempermudah pencatatan kehadiran harian tenaga alih daya (**PT Dapensi Trio Usaha**) yang bertugas di lingkungan **Balai Besar POM (BBPOM) di Palembang**, sekaligus menyediakan panel monitoring terpusat bagi Admin.

Sistem memisahkan antarmuka secara tegas sesuai konteks penggunaan:
1. **Karyawan Outsourcing (`/`, `/login`, `/m/*`):** Pengalaman **Mobile Web App** yang ringan, berfokus pada kecepatan check-in/check-out via kamera & GPS HP, pemantauan riwayat kalender, pengajuan izin/cuti, dan profil.
2. **Administrator (`/admin/*`):** Pengalaman **Desktop Web Dashboard** untuk memantau kehadiran harian, memverifikasi foto selfie & titik koordinat, mengelola karyawan/site/shift, menyetujui izin, serta mengunduh laporan bulanan.

---

## 2. Persona & Hak Akses Pengguna

| Role | Jumlah Data Awal | Akses Route | Kredensial Masuk |
| :--- | :--- | :--- | :--- |
| **`OUTSOURCING`** | 18 Karyawan (4 Jabatan) | `/`, `/login`, `/m/*` | NIK (16 digit) atau Email + Password |
| **`ADMIN`** | 1 Administrator | `/`, `/login`, `/admin/*` | `ADMIN001` / `admin@dapensi.co.id` + Password |

### Distribusi Jabatan Awal (BBPOM Palembang)
1. **Front Office** (2 orang — Perempuan)
2. **Cleaning Service** (7 orang — 3 Perempuan, 4 Laki-laki)
3. **Driver** (3 orang — Laki-laki)
4. **Security** (6 orang — Laki-laki; terbagi Shift Pagi & Shift Malam)

---

## 3. Aturan Bisnis & Kebijakan Absensi

### 3.1 Jadwal Jam Kerja & Toleransi Keterlambatan
Semua perhitungan waktu menggunakan zona waktu **WIB (`Asia/Jakarta`, UTC+7)**. Check-in dinyatakan `HADIR` jika dilakukan maksimal pada `jamMasuk + toleransi`, dan `TERLAMBAT` jika melewati batas toleransi.

| Jabatan | Nama Shift | Jam Masuk | Jam Pulang | Toleransi Keterlambatan | Batas Tepat Waktu | Lintas Hari (`isOvernight`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Cleaning Service** | `Cleaning Service` | `07:00` | `17:00` | `30 menit` | `07:30` | Tidak |
| **Front Office** | `Reguler` | `07:30` | `16:00` | `30 menit` | `08:00` | Tidak |
| **Driver** | `Reguler` | `07:30` | `16:00` | `30 menit` | `08:00` | Tidak |
| **Security (Pagi)** | `Security Shift Pagi` | `08:00` | `20:00` | `30 menit` | `08:30` | Tidak |
| **Security (Malam)** | `Security Shift Malam` | `20:00` | `08:00` | `30 menit` | `20:30` | **Ya** |

> **Catatan Shift Malam (`isOvernight: true`) & Rolling Shift Security:**
> - Petugas **Security** dapat memilih langsung **Shift Pagi** (`08:00 - 20:00`) atau **Shift Malam** (`20:00 - 08:00`) pada halaman Absen Masuk (`/m/absen`) sesuai jadwal *rolling* harian, tanpa Admin perlu mengubah profil shift karyawan setiap hari.
> - Karyawan yang melakukan check-in pada Shift Malam (tanggal `D`) akan menutup sesi kerja yang sama saat melakukan check-out keesokan paginya (tanggal `D+1`).

### 3.2 Kebijakan Lokasi (Geofencing) & Foto Selfie
- Jabatan **Front Office**, **Cleaning Service**, dan **Security** wajib berada di dalam radius lokasi penempatan (`allowOutsideRadius = false`).
- Khusus jabatan **Driver** (`allowOutsideRadius = true`), diperbolehkan melakukan **Absen Dinas** di luar radius BBPOM Palembang dengan syarat **wajib mengisi keterangan tugas/tujuan dinas**.
- Jarak dihitung menggunakan rumus **Haversine** antara koordinat GPS perangkat dan koordinat `Site` (`BBPOM Palembang`, radius default `150` meter — dapat dikalibrasi oleh Admin di `/admin/lokasi`).
- Setiap Check-In dan Check-Out **wajib melampirkan foto selfie** yang diambil secara langsung (dilengkapi watermark waktu & koordinat GPS).

### 3.3 Kebijakan Izin, Sakit, dan Cuti
- Karyawan dapat mengajukan `IZIN`, `SAKIT`, atau `CUTI` untuk rentang tanggal tertentu disertai alasan dan lampiran bukti opsional (JPG/PNG/WebP/PDF, maks. 5 MB).
- Saat Admin menyetujui (`APPROVED`) pengajuan tersebut, sistem otomatis mengisi status kehadiran (`IZIN`/`SAKIT`/`CUTI`) ke tabel `attendances` pada setiap tanggal dalam rentang yang diajukan.

---

## 4. Spesifikasi Fungsional — Mobile Web App (`OUTSOURCING`)

### 4.1 Alur Pra-Login & Autentikasi (`/`, `/login`)
- **Halaman Welcome (`/`):** Tampilan mobile-first dengan foto gedung BBPOM Palembang (`/assets/gambar-login.jpg`), logo Badan POM (`/assets/logo-bpom.png`), lengkungan panel putih, tombol **Login**, dan modal **Panduan Akun**.
- **Transisi Menyambung (*Shared-Element Morph*):** Klik **Login** mengubah tampilan Welcome menjadi form Login dalam satu frame tanpa kedipan reload (sekaligus sinkron dengan URL `/login` dan tombol Back browser).
- **Halaman Login (`/login`):** Input NIK/Email & kata sandi (toggle lihat sandi) + dropdown cepat **Akun Awal (Testing)**.

### 4.2 Navigasi & Transisi Antar Halaman (`/m/*`)
- **Floating Notched Bottom Navigation:** Bar melengkung gelap dengan lekukan cekung di tengah untuk tombol melingkar **Absen** (`/m/absen`) serta 4 ikon navigasi (*Beranda*, *Riwayat*, *Izin*, *Profil*).
- **Transisi Geser Arah:** Berpindah ke tab yang lebih kanan memicu animasi geser ke kiri; berpindah ke tab yang lebih kiri memicu animasi geser ke kanan.

### 4.3 Fitur Halaman Mobile
1. **Beranda (`/m`):**
   - Sapaan personal dinamis (Pagi/Siang/Sore/Malam), jam WIB real-time, dan avatar karakter 3D sesuai jabatan & jenis kelamin.
   - Kartu Hero karakter dengan info lokasi, shift, dan tombol **Lihat Jadwal →** (`/m/profil`).
   - Kartu **Status Absensi Hari Ini** (Jam Masuk, Jam Pulang, Badge Status).
   - Ringkasan angka bulan ini (**Tepat Waktu**, **Terlambat**, **Izin/Cuti**, **Total Jam Kerja**).
   - Kartu **Grafik Kehadiran Bulan Ini (Pie/Donut Chart)** dengan persentase ketepatan waktu dan rincian per kategori.
2. **Absen (`/m/absen`):**
   - Deteksi GPS otomatis + status *Dalam Radius* / *Di Luar Radius*.
   - Live kamera depan (*mirror* + watermark) atau unggah kamera perangkat sebagai fallback.
   - Catatan opsional dan tombol kirim Check-In / Check-Out.
3. **Riwayat (`/m/riwayat`):**
   - **Kalender Bulanan Interaktif** dengan dropdown pilih tahun, navigasi bulan `<` / `>`, dan indikator titik warna di tiap tanggal (*Masuk*, *Terlambat*, *Izin*, *Sakit*, *Cuti*, *Libur*).
   - Dukungan penandaan **Hari Libur Nasional & Akhir Pekan** (menyesuaikan shift Reguler vs Security).
   - Kartu **Detail Tanggal Terpilih** lengkap dengan jam masuk/pulang, durasi kerja, jarak GPS, dan preview foto selfie.
4. **Izin, Sakit & Cuti (`/m/izin`):**
   - Header gradasi serasi dengan ringkasan status (*Menunggu*, *Disetujui*, *Ditolak*).
   - Form pengajuan model *smooth accordion*, tab filter status, dan daftar riwayat pengajuan.
5. **Profil & Jadwal (`/m/profil`):**
   - Kartu hero avatar karakter, informasi karyawan, lokasi & radius site, detail jadwal shift, dropdown **Ganti Kata Sandi**, serta **Modal Konfirmasi Logout** sebelum keluar akun.

---

## 5. Spesifikasi Fungsional — Web Dashboard (`ADMIN`)

1. **Dashboard Overview (`/admin`):** KPI harian (Total Karyawan, Hadir, Terlambat, Izin/Cuti, Belum Absen, Approval Pending), breakdown kehadiran per jabatan, feed aktivitas terbaru, dan daftar karyawan belum absen.
2. **Monitoring Absensi (`/admin/absensi`):** Filter rentang tanggal, jabatan, status, pencarian nama/NIK; detail foto selfie & tautan Google Maps; input/koreksi manual; Export CSV.
3. **Data Karyawan (`/admin/karyawan`):** CRUD karyawan outsourcing, filter jabatan, pengaturan site & shift, serta reset password.
4. **Lokasi & Radius (`/admin/lokasi`):** CRUD client site, kalibrasi koordinat GPS (termasuk tombol *Ambil Lokasi Saat Ini*), dan pengaturan radius geofencing.
5. **Jabatan & Shift (`/admin/shift`):** CRUD master jabatan (termasuk flag `allowOutsideRadius`) dan master shift (jam masuk, jam pulang, toleransi terlambat, dan flag `isOvernight`).
6. **Approval Izin (`/admin/izin`):** Filter status, preview lampiran bukti, dan aksi Setujui / Tolak dengan catatan admin.
7. **Laporan Bulanan (`/admin/laporan`):** Rekap bulanan per karyawan dan jabatan (Hadir, Terlambat, Total Masuk, Izin, Sakit, Cuti, Alpha, Total Jam Kerja) siap Export CSV.

---

## 6. Arsitektur Database (MySQL via Prisma ORM)

Database `absensi_outsourcing` terdiri dari 6 tabel utama:
- `positions` — Master jabatan (`Front Office`, `Cleaning Service`, `Driver`, `Security`).
- `sites` — Lokasi penempatan beserta koordinat & radius geofencing.
- `shifts` — Master shift kerja (`Reguler`, `Cleaning Service`, `Security Shift Pagi`, `Security Shift Malam`).
- `users` — Akun `ADMIN` dan `OUTSOURCING` (termasuk `nik`, `gender`, `companyName`, relasi `positionId`, `siteId`, `shiftId`).
- `attendances` — Catatan harian unik per `(userId, date)` untuk check-in/out, koordinat, jarak, foto, dan status.
- `leave_requests` — Pengajuan izin/sakit/cuti beserta lampiran dan jejak persetujuan Admin.

---

## 7. Kriteria Penerimaan (Acceptance Criteria)

1. **Autentikasi & Otorisasi:** Role `OUTSOURCING` hanya dapat mengakses `/m/*` dan API `/api/employee/*`; role `ADMIN` diarahkan ke `/admin/*` dan tidak dapat ditembus akun outsourcing (`403 Forbidden`).
2. **Validasi Jam & Toleransi:**
   - Cleaning Service check-in `<= 07:30` berstatus `HADIR`; `>= 07:31` berstatus `TERLAMBAT`.
   - Front Office & Driver check-in `<= 08:00` berstatus `HADIR`; `>= 08:01` berstatus `TERLAMBAT`.
   - Security Shift Pagi check-in `<= 08:30` berstatus `HADIR`; `>= 08:31` berstatus `TERLAMBAT`.
   - Security Shift Malam check-in `<= 20:30` berstatus `HADIR`; `>= 20:31` berstatus `TERLAMBAT`, serta check-out keesokan paginya menutup record shift malam tersebut.
3. **Geofencing & Selfie:** Pengajuan absen di luar radius site ditolak oleh server (`400 Bad Request`), dan absen tanpa foto selfie atau koordinat ditolak.
4. **Integritas Data & Build:** `npx tsc --noEmit` dan `npm run build` lulus tanpa error; seluruh data tersimpan persisten di MySQL dan dapat dipantau melalui phpMyAdmin.
