# Product Requirements Document (PRD)
## Fitur Logbook Pekerjaan Harian (Wajib Sebelum Check-Out), Lampiran Foto Terkompresi, & Halaman Admin Logbook

- **Versi Dokumen:** 1.0
- **Tanggal:** 31 Desember 2026
- **Status:** Siap Eksekusi
- **Target Pengguna:** Karyawan Outsourcing (`/m`, `/m/absen`, `/m/riwayat`) & Administrator (`/admin/logbook`)
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Prisma ORM, MySQL

---

## 1. Latar Belakang & Tujuan

Agar aktivitas kerja harian tenaga alih daya (Front Office, Cleaning Service, Driver, Security) tercatat akuntabel sebelum pulang kerja, sistem memerlukan modul **Logbook Harian** yang terintegrasi dengan alur absensi:
1. Setelah **Check-In (Absen Masuk)** berhasil, karyawan mengisi **Logbook Pekerjaan Hari Ini** (uraian pekerjaan yang dikerjakan + opsional lampiran foto hingga 3 foto).
2. Karyawan baru diperbolehkan melakukan **Check-Out (Absen Pulang)** setelah Logbook untuk shift hari tersebut selesai diisi dan disimpan.
3. Foto lampiran maksimal berukuran **10 MB** per file saat dipilih, dan **otomatis dikompresi sekecil mungkin** di perangkat sebelum disimpan agar hemat kuota karyawan dan hemat kapasitas VPS.
4. Di panel Admin disediakan halaman khusus terpisah **`/admin/logbook`** (tidak digabung ke halaman Monitoring Absensi `/admin/absensi`).

---

## 2. Aturan Bisnis & Validasi

| Aspek | Aturan yang Diterapkan |
| :--- | :--- |
| **Syarat Pengisian Logbook** | Tersedia setelah karyawan berhasil **Check-In** (`status` `HADIR` atau `TERLAMBAT`) pada shift aktif hari ini (atau shift malam semalam yang belum Check-Out). |
| **Kunci Check-Out** | Tombol **Absen Pulang** terkunci di `/m/absen` dan ditolak oleh API (`POST /api/employee/attendance` mode `CHECK_OUT`) apabila Logbook untuk absensi aktif tersebut belum diisi. |
| **Isi Form Logbook** | 1. **Pekerjaan Hari Ini (`workActivity`)**: Wajib diisi minimal 10 karakter.<br>2. **Lampiran Foto**: Opsional, **0 s.d. 3 foto** per logbook. |
| **Batas Upload & Kompresi** | Ukuran file mentah maksimal **10 MB** per foto (format gambar). Sistem otomatis mengompresi di browser via `<canvas>` (resize dimensi maks `1024px–1280px`, konversi ke **WebP/JPEG**, penurunan kualitas bertahap hingga sekecil mungkin target ≤ `90 KB`) dan menampilkan rasio penghematan ukuran (`Asli → Hasil Kompresi`). |
| **Pengingat di Beranda (`/m`)** | Jika karyawan sudah Check-In dan belum mengisi Logbook, Beranda menampilkan banner pengingat + tautan langsung ke `/m/absen` untuk mengisi Logbook. |
| **Dinas Lanjutan** | Bila menggunakan alur pulang sementara lalu dinas luar, 1 Logbook terikat ke record absensi hari tersebut dan dapat diperbarui sebelum absen pulang akhir. |
| **Halaman Admin Terpisah (`/admin/logbook`)** | Halaman tersendiri di sidebar Admin untuk memantau seluruh Logbook harian (filter tanggal, jabatan, pencarian nama/NIK, pagination 18 baris/halaman, galeri foto lightbox, dan info jumlah karyawan Check-In yang belum mengisi logbook). |

---

## 3. Rancangan Teknis

### 3.1 Perubahan Skema Database (`prisma/schema.prisma`)
- **`AttendanceLogbook`** (`attendance_logbooks`): `id`, `attendanceId` (`@unique`, FK ke `Attendance` onDelete Cascade), `userId` (FK ke `User`), `workActivity` (`@db.Text`), `submittedAt`, `updatedAt`.
- **`AttendanceLogbookPhoto`** (`attendance_logbook_photos`): `id`, `logbookId` (FK ke `AttendanceLogbook` onDelete Cascade), `fileUrl`, `originalSizeBytes`, `compressedSizeBytes`, `sortOrder`, `createdAt`.

### 3.2 Penyimpanan File & Keamanan Akses
- File foto logbook disimpan di `public/uploads/logbooks/`.
- Whitelist folder `"logbooks"` ditambahkan pada `src/lib/upload.ts`, `src/app/api/uploads/[...path]/route.ts`, dan `next.config.ts`.
- Akses URL `/api/uploads/logbooks/[file]` hanya diizinkan untuk **karyawan pemilik** dan **Admin**.

### 3.3 Endpoint API
- `POST /api/employee/logbook` (`multipart/form-data`): simpan/perbarui logbook & lampiran foto (maks 3 foto, validasi min 10 karakter pekerjaan), hapus file lama jika foto diganti/dihapus.
- `POST /api/employee/attendance` (`CHECK_OUT`): wajib cek keberadaan `AttendanceLogbook` pada `target.id` sebelum mengizinkan absen pulang.
- `GET /api/employee/dashboard` & `GET /api/employee/history`: sertakan data `logbook` + `photos` pada absensi aktif & riwayat.
- `GET /api/admin/logbooks`: data pagination (18/halaman), filter tanggal/jabatan/cari nama-NIK, serta ringkasan statistik logbook & karyawan yang belum mengisi logbook.
