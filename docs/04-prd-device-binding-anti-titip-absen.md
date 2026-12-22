# Product Requirements Document (PRD)
## Penguncian Perangkat (Device Binding) & Deteksi Pemakaian Perangkat Orang Lain

- **Versi Dokumen:** 1.0
- **Tanggal:** 19 Desember 2026
- **Status:** Draft Rencana (Siap Ditinjau Sebelum Eksekusi)
- **Target Pengguna:** Karyawan Outsourcing (`/login`, `/m/*`) & Administrator (`/admin/*`)
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Prisma ORM, MySQL

---

## 1. Latar Belakang & Tujuan

Untuk mencegah praktik **titip absen** (karyawan meminta rekan kerja melakukan check-in/check-out dari HP rekan tersebut), sistem perlu mengikat **1 akun karyawan = 1 perangkat HP** (*Device Binding*).

Berdasarkan kebijakan terbaru:
1. **Memakai Perangkat Milik Karyawan Lain (Titip Absen):** Karyawan **tetap berhasil login** ke aplikasi agar dapat melihat peringatan, namun langsung muncul **Banner Peringatan Wajib Logout** yang menampilkan pemilik perangkat tersebut beserta **tombol Keluar langsung di banner**, dan sistem **memblokir fitur absen** (*tidak bisa absen*).
2. **Memakai Perangkat Baru / Berbeda (Belum Terdaftar Milik Orang Lain):** Karyawan **tetap bisa absen**, namun sistem menandai absensi dengan `isDeviceMismatch = true` sehingga **terlihat di Dashboard & Monitoring Admin** bahwa karyawan tersebut menggunakan *device* lain.
3. **Kepemilikan Perangkat Eksklusif 1-ke-1:** Satu perangkat (`deviceId`) hanya boleh terikat ke **1 akun karyawan aktif** (tidak bisa didaftarkan ke banyak akun sekaligus).

---

## 2. Mekanisme Identifikasi Perangkat (Browser / Web App)

Karena aplikasi berjalan di browser HP (Web App), sistem tidak dapat membaca IMEI/Serial Number. Identifikasi perangkat menggunakan kombinasi **2 lapis**:

1. **`deviceId` (Device Token Persisten):**
   - UUID v4 acak yang dibuat sekali di browser HP lalu disimpan permanen di **`localStorage`** + **`cookie` jangka panjang (`absensi_device_id`, 365 hari)** agar tetap sinkron antara client dan server.
2. **`deviceFingerprint` & `deviceName`:**
   - Ringkasan karakteristik perangkat (hash SHA-256 dari kombinasi *User-Agent*, `platform`, resolusi layar, `devicePixelRatio`, `hardwareConcurrency`, zona waktu, dan *canvas fingerprint*) serta label terbaca manusia seperti `Android • Chrome (393x851)`.

---

## 3. Aturan Bisnis & Skenario Deteksi

### 3.1 Pengikatan Pertama Kali (*First-Time Binding*)
Saat karyawan (`OUTSOURCING`) berhasil **Login** (atau saat melakukan **Absen** jika belum memiliki `boundDeviceId`):
- **Kondisi Normal:** Akun belum punya `boundDeviceId` **DAN** `deviceId` HP saat ini **belum** terikat ke akun lain.
- **Aksi Sistem:** Sistem otomatis mengunci akun ke HP tersebut (`boundDeviceId`, `boundDeviceFingerprint`, `boundDeviceName`, `deviceBoundAt` disimpan di tabel `users`).

### 3.2 Skenario Saat Karyawan Memakai HP Lain / HP Rekan Kerja
Kepemilikan asli di `users.boundDeviceId` **TIDAK BOLEH tertimpa** secara otomatis (hanya Admin yang boleh melakukan *Reset Perangkat*).

| Skenario | Kondisi Terdeteksi | Status, Akses Absen & Keterangan |
| :--- | :--- | :--- |
| **1. Pakai HP Rekan Kerja (Device Token Cocok)** | `currentDeviceId` ternyata milik `boundDeviceId` akun karyawan lain (`pemilik != userLogin`) | **Login berhasil, ABSEN DIBLOKIR.** Muncul banner peringatan wajib logout dengan tombol **Keluar** + keterangan pemilik (`[Nama] ([NIK])`) |
| **2. Pakai HP Rekan via Mode Incognito / Browser Berbeda** | `currentDeviceId` baru/kosong, namun `currentFingerprint` cocok secara unik dengan `boundDeviceFingerprint` karyawan lain | **Login berhasil, ABSEN DIBLOKIR.** Muncul banner peringatan wajib logout dengan tombol **Keluar** + keterangan dugaan pemilik |
| **3. Pakai HP Baru / Browser Lain / Hapus Cache Sendiri** | Akun sudah punya `boundDeviceId` berbeda, dan `currentDeviceId` belum dimiliki akun lain | **Bisa absen**, ditandai **`isDeviceMismatch = true`**, `deviceOwnerUserId = null`, tampil di Admin: **"Menggunakan perangkat berbeda (...)"** |
| **4. Akun Belum Terikat, Tetapi Pakai HP yang Sudah Terikat ke Akun Lain** | `userLogin.boundDeviceId == null`, tetapi `currentDeviceId` sudah menjadi `boundDeviceId` milik karyawan lain | Perangkat **tidak diikat** ke `userLogin`. **ABSEN DIBLOKIR** + muncul banner peringatan wajib logout |
| **5. Sesuai Perangkat Terdaftar** | `currentDeviceId === userLogin.boundDeviceId` | **`isDeviceMismatch = false`** (Normal, bisa absen) |

> **Catatan Keamanan:** Jika di satu HP yang sama ada beberapa akun mencoba absen pada hari yang sama, hanya pemilik sah (`boundDeviceId`) yang dianggap normal, sedangkan akun lainnya otomatis tercatat memakai perangkat milik pemilik tersebut.

---

## 4. Perubahan Skema Database (`prisma/schema.prisma`)

### 4.1 Model `User` (`users`)
Menambahkan kolom penguncian perangkat:
- `boundDeviceId` (`String? @unique @db.VarChar(100)`) — Menjamin 1 device token hanya bisa mengunci maksimal 1 akun di level database!
- `boundDeviceFingerprint` (`String? @db.VarChar(128)`)
- `boundDeviceName` (`String? @db.VarChar(150)`)
- `deviceBoundAt` (`DateTime?`)

### 4.2 Model `Attendance` (`attendances`)
Menambahkan kolom jejak perangkat saat Check-In / Check-Out:
- `checkInDeviceId` (`String? @db.VarChar(100)`)
- `checkInDeviceName` (`String? @db.VarChar(150)`)
- `checkOutDeviceId` (`String? @db.VarChar(100)`)
- `checkOutDeviceName` (`String? @db.VarChar(150)`)
- `isDeviceMismatch` (`Boolean @default(false)`)
- `deviceOwnerUserId` (`Int?`) + relasi opsional `deviceOwner` ke `User` (atau sekaligus menyimpan ringkasan teks di `deviceMismatchNote` `String? @db.VarChar(255)` agar tetap tercatat meski akun pemilik suatu saat dihapus).

---

## 5. Spesifikasi Fungsional & Antarmuka (UI/UX)

### 5.1 Sisi Karyawan (`/login`, `/m/absen`, `/m/profil`)
1. **Utilitas Client (`src/lib/device.ts`):**
   - Menghasilkan dan membaca `deviceId` (UUID tersimpan di `localStorage` + *cookie*), `deviceFingerprint`, serta `deviceName`.
2. **Saat Login (`src/components/AuthFlowScreen.tsx` & `/api/auth/login`):**
   - Mengirim payload perangkat saat login.
   - Khusus role `OUTSOURCING`: melakukan *First-Time Binding* jika masih kosong & perangkat belum dimiliki orang lain. (Jika terdeteksi memakai HP orang lain, tetap boleh masuk sesuai Opsi B).
3. **Saat Absen (`/m/absen` & `/api/employee/attendance`):**
   - Mengirim identitas perangkat saat **Check-In** dan **Check-Out**.
   - Jika terdeteksi `isDeviceMismatch = true`, proses absen tetap berhasil disimpan, disertai informasi lembut di status absensi atau riwayat bahwa absen tercatat dengan *flag* perangkat berbeda.
4. **Di Halaman Profil (`/m/profil`):**
   - Menampilkan status perangkat terdaftar (*contoh: Perangkat Terdaftar: Android • Chrome*) agar karyawan tahu akunnya terikat ke HP mana.

### 5.2 Sisi Admin (`/admin`, `/admin/absensi`, `/admin/karyawan`)
1. **Dashboard Admin (`/admin` & `/api/admin/overview`):**
   - Menambahkan informasi / badge merah kecil jika ada absensi hari ini yang terdeteksi `isDeviceMismatch = true` (beserta jumlah temuan di KPI / Aktivitas Terbaru).
2. **Monitoring Absensi (`/admin/absensi` & `/api/admin/attendances`):**
   - Menampilkan **Badge Peringatan Merah** langsung pada baris tabel (kolom Status / Aksi / Info Perangkat), misalnya:
     `⚠ Perangkat Lain` + subteks **`Memakai HP: Rizal Effendi`** (atau *Perangkat Baru / Tidak Dikenal*).
   - Di modal **Detail GPS & Foto**, menampilkan blok informasi **Identitas Perangkat Masuk & Pulang** beserta nama pemilik perangkat jika terdeteksi memakai HP rekan kerja.
   - Menambahkan kolom status perangkat di **Export CSV**.
3. **Data Karyawan (`/admin/karyawan` & `/api/admin/users/[id]`):**
   - Menampilkan status ikatan perangkat di tabel karyawan (*Terkunci: Android Chrome* / *Belum Terikat*).
   - Menambahkan tombol **Reset Perangkat** (beserta modal konfirmasi bergaya solid Cyan–Teal) untuk melepas `boundDeviceId` jika karyawan ganti HP baru, HP rusak, atau membersihkan *cache browser*.

---

## 6. Batasan Teknis & Mitigasi

1. **Hapus Cache / Ganti Browser di HP Sendiri:**
   - Karena `deviceId` berbasis storage browser, jika karyawan menghapus data browser atau pindah dari Chrome ke browser lain, sistem akan menganggapnya perangkat berbeda (`isDeviceMismatch = true`).
   - **Solusi:** Admin cukup klik **Reset Perangkat** di `/admin/karyawan`, lalu karyawan login ulang dari browser utamanya untuk mengikat ulang perangkat.
2. **Karyawan Menggunakan Incognito pada HP Teman:**
   - Meski mode Incognito membuat `deviceId` baru, pengecekan lapis kedua via **`deviceFingerprint`** tetap membantu mendeteksi kemiripan perangkat dengan HP teman yang sudah terdaftar.

---

## 7. Rencana Langkah Implementasi

| Tahap | File | Pekerjaan |
| :---: | :--- | :--- |
| **1** | `prisma/schema.prisma` | Menambah kolom device binding di `User` & jejak device mismatch di `Attendance`, lalu `npx prisma db push` & `npx prisma generate`. |
| **2** | `src/lib/device.ts` & `src/lib/device-server.ts` | Helper pengumpul `deviceId`/`fingerprint`/`deviceName` di client & fungsi validasi + deteksi pemilik perangkat di server. |
| **3** | `/api/auth/login`, `/api/employee/attendance`, `/api/auth/me` | Mengirim dan memproses verifikasi device binding serta menyimpan `isDeviceMismatch` & `deviceMismatchNote`. |
| **4** | `/api/admin/users/[id]`, `/api/admin/attendances`, `/api/admin/overview` | Menambah aksi `resetDevice` admin serta menyertakan data device mismatch ke dashboard & monitoring absensi. |
| **5** | UI Mobile & Admin | Update `AuthFlowScreen.tsx`, `/m/absen`, `/m/profil`, `/admin`, `/admin/absensi`, dan `/admin/karyawan`. |
| **6** | Verifikasi | `npx tsc --noEmit` dan `npm run build` + uji coba alur di 2 akun/perangkat berbeda. |
