# Product Requirements Document (PRD)
## Kustomisasi Avatar Mandiri & Auto-Cleanup pada Halaman Profil Karyawan Outsourcing

- **Versi Dokumen:** 1.0
- **Tanggal:** 21 Desember 2026
- **Status:** Draft Rencana (Menunggu Review Sebelum Eksekusi)
- **Target Pengguna:** Karyawan Outsourcing di `/m/profil` & tampilan lintas halaman (`/m`, `/m/profil`, `/admin`, `/admin/karyawan`, `/admin/izin`, `/admin/laporan`)
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Prisma ORM, MySQL

---

## 1. Latar Belakang & Tujuan

Saat ini setiap karyawan outsourcing menampilkan gambar karakter default berdasarkan jabatan dan jenis kelamin melalui helper `getAvatarImage()` ([src/lib/avatar.ts](file:///c:/absensi-outsorching/src/lib/avatar.ts)), yaitu `/assets/avatar/Front-Office.png`, `Cleaning-Service-lakilaki.png`, `Cleaning-Service-perempuan.png`, `security.png`, dan `driver.png`.

Agar tampilan lebih personal tanpa merusak estetika desain **Cyan-Teal Glassmorphism** (terutama pada Hero Card di Beranda `/m` di mana karakter tampil menyatu di atas gradien latar), karyawan perlu diberi fitur untuk mengganti avatar sendiri dari halaman **`/m/profil`**, tetap dapat mengembalikannya ke avatar default jabatan kapan saja, serta menjaga kebersihan storage server VPS agar file lama tidak menumpuk.

**Tujuan Fitur:**
1. Mengizinkan karyawan outsourcing mengunggah dan mengganti avatar pribadi langsung dari `/m/profil`.
2. Menyediakan opsi **Kembali ke Avatar Default Jabatan** kapan saja.
3. Mewajibkan gambar memiliki **latar belakang transparan** (format PNG/WebP dengan kanal alpha transparan) serta menganjurkan rasio **1:1 (opsional)**.
4. Menghapus file avatar lama secara otomatis setiap kali karyawan mengganti dengan foto baru atau mereset ke default, sehingga tidak ada file sampah menumpuk di server.
5. Menampilkan avatar custom secara konsisten di **Beranda (`/m`)**, **Profil (`/m/profil`)**, dan **halaman Admin** (`/admin`, `/admin/karyawan`, `/admin/izin`, `/admin/laporan`).

---

## 2. Aturan Bisnis & Validasi

| Aspek | Aturan yang Diterapkan |
| :--- | :--- |
| **Target Pengguna** | Karyawan aktif dengan role `OUTSOURCING` melalui halaman `/m/profil`. |
| **Background Transparan (WAJIB)** | Gambar **wajib memiliki latar belakang transparan**. Hanya menerima file **`PNG`** (`image/png`) atau **`WebP`** (`image/webp`) — format `JPG/JPEG` ditolak karena tidak mendukung transparansi. Pada sisi client (browser) dilakukan pemeriksaan piksel melalui `<canvas>` (`alpha < 255`); jika seluruh gambar opaque/solid tanpa area transparan, unggahan **ditolak otomatis** dengan pesan error yang jelas. |
| **Rasio Ukuran 1:1 (OPSIONAL)** | Diinformasikan secara jelas bahwa ukuran **1:1 (persegi)** sangat disarankan agar hasil rapi dan proporsional. Bila pengguna mengunggah gambar non-1:1 namun sudah transparan, sistem tetap mengizinkan unggahan (hanya menampilkan info pengingat di pratinjau). |
| **Batas Ukuran File** | Maksimal **2 MB** per gambar agar ringan dimuat di aplikasi mobile dan tabel Admin. |
| **Auto-Cleanup File Lama** | Setiap kali karyawan mengunggah avatar baru (`POST /api/employee/avatar`), setelah URL baru tersimpan di database, sistem **otomatis menghapus file avatar lama** yang sebelumnya tersimpan di disk (`public/uploads/avatars/...`). Dengan demikian maksimal hanya tersimpan **1 file avatar aktif per karyawan**. Jika update DB gagal, file baru ikut dihapus agar tidak meninggalkan file yatim. |
| **Kembali ke Default** | Tersedia tombol **Kembali ke Avatar Default** (`DELETE /api/employee/avatar`) yang menghapus file custom lama dari disk dan mengosongkan kolom `avatarUrl` di database (`null`), sehingga seluruh halaman otomatis menampilkan gambar bawaan jabatan. |
| **Keamanan Akses File** | File disimpan di `public/uploads/avatars/` dan diakses lewat route `/api/uploads/avatars/[file]` yang mensyaratkan sesi login aktif (`OUTSOURCING` maupun `ADMIN`) serta validasi nama file dan path traversal. |

---

## 3. Desain Antarmuka Pengguna (`/m/profil`) & Sinkronisasi Lintas Halaman

### 3.1 Kartu Hero Profil & Modal Kelola Avatar (`/m/profil`)
- Pada avatar di bagian atas halaman [src/app/m/profil/page.tsx](file:///c:/absensi-outsorching/src/app/m/profil/page.tsx), ditambahkan tombol aksi **Ubah Avatar** (ikon kamera di pojok avatar / tombol di dekat nama).
- Saat diklik, terbuka modal/bottom-sheet **Ganti Avatar Profil** yang berisi:
  1. **Kotak Panduan Ketentuan Gambar:**
     - **Wajib:** Background transparan (format **PNG** atau **WebP**).
     - **Disarankan (Opsional):** Rasio ukuran **1:1** (contoh `512 x 512 px`), maks. **2 MB**.
  2. **Preview Langsung di Atas Background Cyan-Teal:**
     - Menampilkan pratinjau gambar yang dipilih di atas latar gradien Cyan-Teal (menyerupai Hero Card di `/m`) sekaligus preview bulat profil, sehingga karyawan bisa langsung melihat apakah background-nya sudah benar-benar transparan.
     - Jika gambar terdeteksi tidak memiliki piksel transparan, muncul kotak peringatan merah dan tombol **Simpan Avatar** dinonaktifkan.
     - Jika rasio bukan 1:1 (tetapi transparan), muncul badge info ringan *"Rasio disarankan 1:1 agar optimal"* dan tetap boleh disimpan.
  3. **Tombol Aksi:**
     - **Pilih Gambar** (`accept="image/png,image/webp"`).
     - **Simpan Avatar** (mengunggah dan otomatis mengganti/menghapus file lama).
     - **Kembali ke Avatar Default** (muncul apabila karyawan sedang menggunakan avatar custom).

### 3.2 Tampilan Lintas Halaman
Helper `getAvatarImage(positionName, gender, customAvatarUrl)` akan memprioritaskan `customAvatarUrl` jika tersedia, sehingga avatar custom otomatis muncul di:
- **Beranda Mobile (`/m`):** Top Greeting Bar & Hero Character Card ([src/app/m/page.tsx](file:///c:/absensi-outsorching/src/app/m/page.tsx)).
- **Profil Mobile (`/m/profil`):** Hero Avatar ([src/app/m/profil/page.tsx](file:///c:/absensi-outsorching/src/app/m/profil/page.tsx)).
- **Dashboard Admin (`/admin`):** Kartu Top 3 Tercepat & Daftar Kehadiran Terbaru ([src/app/admin/page.tsx](file:///c:/absensi-outsorching/src/app/admin/page.tsx)).
- **Data Karyawan Admin (`/admin/karyawan`):** Kolom foto profil karyawan ([src/app/admin/karyawan/page.tsx](file:///c:/absensi-outsorching/src/app/admin/karyawan/page.tsx)).
- **Approval Izin Admin (`/admin/izin`):** Daftar pengajuan karyawan ([src/app/admin/izin/page.tsx](file:///c:/absensi-outsorching/src/app/admin/izin/page.tsx)).
- **Laporan Bulanan Admin (`/admin/laporan`):** Tabel rekap bulanan karyawan ([src/app/admin/laporan/page.tsx](file:///c:/absensi-outsorching/src/app/admin/laporan/page.tsx)).

*(Catatan: Untuk daftar ringkasan per jabatan di `/admin/lokasi` dan `/admin/shift` tetap memakai avatar representatif jabatan karena bukan mewakili individu tertentu).*

---

## 4. Rancangan Teknis

### 4.1 Perubahan Schema Database (`prisma/schema.prisma`)
Menambahkan field opsional pada model `User`:
```prisma
avatarUrl String? @db.VarChar(255)
```

### 4.2 Penyimpanan & Serving File Upload
- **`src/lib/upload.ts`**:
  - Memperluas tipe folder `saveUploadedFile` / helper khusus `saveAvatarFile` agar mendukung folder `"avatars"`, validasi ketat tipe MIME (`image/png`, `image/webp`) + batas ukuran `2 MB`, serta memastikan `deleteUploadedFile` juga mendukung folder `"avatars"` saat mengganti atau mereset avatar.
- **`src/app/api/uploads/[...path]/route.ts`** & **`next.config.ts`**:
  - Menambahkan folder `"avatars"` ke daftar folder yang diizinkan pada `/api/uploads/...` dan `rewrites` `/uploads/:folder/...`.
  - Karena avatar milik karyawan ditampilkan juga pada panel Admin dan aplikasi karyawan yang login, akses `GET /api/uploads/avatars/[file]` diizinkan untuk user yang terautentikasi (`session !== null`).

### 4.3 API Endpoint Baru: `/api/employee/avatar` (`src/app/api/employee/avatar/route.ts`)
- **`POST /api/employee/avatar`**:
  1. Autentikasi sesi `OUTSOURCING`.
  2. Validasi `FormData` file (`image/png` atau `image/webp`, maks. 2 MB, serta cek signature magic-bytes PNG/WebP di server agar ekstensi palsu tidak lolos).
  3. Ambil `avatarUrl` lama dari `prisma.user.findUnique`.
  4. Simpan file baru ke disk (`public/uploads/avatars/avatar-<nik>-<timestamp>-<rand>.<ext>`).
  5. Update `prisma.user.update({ data: { avatarUrl: newUrl } })` dalam `try/catch` (jika DB gagal, hapus `newUrl`).
  6. Setelah update DB sukses, panggil `deleteUploadedFile(oldAvatarUrl)` agar file lama langsung terhapus.
  7. Kembalikan `{ success: true, avatarUrl: newUrl, message }`.
- **`DELETE /api/employee/avatar`**:
  1. Autentikasi sesi `OUTSOURCING`.
  2. Ambil `avatarUrl` lama, update `avatarUrl: null` di DB, lalu hapus file lama via `deleteUploadedFile(oldAvatarUrl)`.
  3. Kembalikan `{ success: true, avatarUrl: null, message }`.

### 4.4 Helper & Sinkronisasi API Terkait
- **`src/lib/avatar.ts`**: Memperbarui signature `getAvatarImage(positionName, gender, avatarUrl?)`.
- **`src/app/api/auth/me/route.ts`** & **`src/app/api/employee/dashboard/route.ts`**: Sertakan `avatarUrl` pada `select` user.
- **Endpoint Admin**:
  - `src/app/api/admin/overview/route.ts`: Sertakan `avatarUrl` pada `fastestCheckIns` dan `recentAttendances.user`.
  - `src/app/api/admin/users/route.ts` & `src/app/api/admin/users/[id]/route.ts`: Sertakan `avatarUrl` pada `select` (plus opsional hapus `avatarUrl` di disk jika admin menghapus akun user lewat `DELETE /api/admin/users/[id]`).
  - `src/app/api/admin/leaves/route.ts`: Sertakan `user.avatarUrl`.
  - `src/lib/monthly-report.ts`: Sertakan `avatarUrl` pada `MonthlyReportRow`.

---

## 5. Rencana Verifikasi Setelah Eksekusi
1. Jalankan `npx prisma db push` & `npx prisma generate` untuk menerapkan kolom `avatarUrl`.
2. Uji validasi client & server:
   - Upload JPG atau PNG tanpa area transparan -> ditolak dengan pesan wajib background transparan.
   - Upload PNG transparan non-1:1 -> tetap berhasil disimpan dengan catatan info rasio.
   - Upload PNG transparan kedua kalinya -> URL berubah, file pertama terhapus otomatis dari `public/uploads/avatars/`.
   - Klik **Kembali ke Avatar Default** -> `avatarUrl` kembali `null`, file di disk terhapus, dan semua halaman kembali menampilkan avatar default jabatan.
3. Jalankan `npm run lint` (`tsc --noEmit`) dan `npm run build` tanpa error.
