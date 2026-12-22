# Product Requirements Document (PRD)
## Opsi Izin Langsung pada Halaman Absensi Karyawan Outsourcing

- **Versi Dokumen:** 1.0
- **Tanggal:** 21 Desember 2026
- **Status:** Draft Rencana (Menunggu Review Sebelum Eksekusi)
- **Target Pengguna:** Seluruh Karyawan Outsourcing (`Front Office`, `Cleaning Service`, `Driver`, `Security`) di `/m/absen` & Administrator di `/admin/absensi`, `/admin/laporan`
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Prisma ORM, MySQL

---

## 1. Latar Belakang & Tujuan

Saat ini, pengajuan izin/sakit pada menu `/m/izin` (`LeaveRequest`) berstatus **`PENDING`** dan baru masuk ke catatan kehadiran (`attendances`) setelah **Admin menyetujuinya (`APPROVED`)**. Pada kondisi mendesak (misalnya karyawan tiba-tiba sakit di pagi hari, ada musibah keluarga, atau kendala darurat), Admin mungkin belum sempat membuka panel Admin di jam kerja pagi hari—sehingga karyawan berisiko tercatat **Belum Absen** atau otomatis menjadi **`ALPHA`** ketika jam kerja berakhir.

**Tujuan Fitur:**
1. Menyediakan **opsi Izin langsung saat melakukan absen** pada halaman [src/app/m/absen/page.tsx](file:///c:/absensi-outsorching/src/app/m/absen/page.tsx) untuk **seluruh jabatan outsourcing**.
2. Mempermudah proses dalam kondisi darurat/sakit: **tidak wajib foto selfie**, **tidak dikunci oleh radius kantor BBPOM**, dan **tidak wajib melakukan absen pulang**.
3. Menjaga akuntabilitas dan kejelasan alasan ketidakhadiran dengan **wajib mengisi keterangan yang jelas minimal 20 karakter**.
4. Otomatis mencegah karyawan terkena **Auto-ALPHA** maupun notifikasi pengingat pulang karena status kehadiran hari itu langsung tercatat sebagai **`IZIN`** (atau **`SAKIT`**).

---

## 2. Aturan Bisnis & Validasi

| Aspek | Aturan yang Diterapkan |
| :--- | :--- |
| **Target Pengguna** | Seluruh karyawan aktif `OUTSOURCING` (semua jabatan: Front Office, Cleaning Service, Driver, Security). |
| **Kondisi Ketersediaan** | Muncul saat karyawan **belum melakukan absen masuk** hari ini, bukan sedang dalam status cuti/izin, dan bukan hari libur rutin jabatan (mis. Sabtu–Minggu Front Office). |
| **Foto Selfie** | **TIDAK WAJIB.** Kamera otomatis dimatikan saat opsi Izin dipilih (opsional jika ingin menampilkan keterangan bahwa selfie tidak diperlukan). |
| **Geofencing / Radius BBPOM** | **BEBAS RADIUS.** Karyawan bisa mengirim izin dari rumah/klinik/luar lokasi BBPOM. Koordinat GPS tetap dapat disimpan secara opsional apabila tersedia. |
| **Validasi Keterangan** | **WAJIB minimal 20 karakter** (setelah `trim()`). UI menampilkan penghitung karakter *real-time* (`0 / 20 karakter minimal`) dan server memvalidasi ulang (`notes.length >= 20`). |
| **Absen Pulang** | **TIDAK WAJIB.** Karena status di database langsung tersimpan sebagai `IZIN` / `SAKIT`, halaman `/m/absen` akan langsung menampilkan *"Anda tercatat sedang IZIN/SAKIT hari ini"* tanpa form Check-Out. |
| **Keamanan Anti-Titip** | Validasi ***Device Binding*** tetap aktif — karyawan tetap harus mengirim dari HP sendiri (diblokir jika memakai HP milik rekan kerja). |
| **Interaksi Auto-ALPHA & Push** | Karena record hari ini sudah tercatat di tabel `attendances`, sistem **Auto-ALPHA** dan **Push Notifikasi Pengingat Absen** otomatis melewati karyawan tersebut pada hari itu. |

---

## 3. Desain Antarmuka Pengguna (`/m/absen`)

### 3.1 Pemilih Mode di Bagian Atas Halaman Absen
Saat karyawan membuka `/m/absen` sebelum check-in, tampil dua tab pilihan mode utama bertema Cyan-Teal Glassmorphism:
1. **`Hadir Kerja`** *(default)* — alur absensi masuk biasa (pilih WFO/WFH jika tersedia, pilih Shift Security jika rolling, GPS dalam radius / dinas luar, kamera selfie wajib).
2. **`Izin / Sakit`** — langsung mengubah tampilan form menjadi mode Izin Darurat/Mendadak:
   - Mematikan stream kamera depan (`stopCamera()`) secara otomatis agar privasi dan baterai aman.
   - Menyembunyikan syarat kunci radius lokasi & kartu kamera selfie.
   - Menampilkan **Jenis Keterangan** (pilihan `Izin` atau `Sakit` — agar rekap bulanan di `/admin/laporan` akurat memisahkan kolom `Izin` dan `Sakit`).
   - Menampilkan **Form Keterangan Jelas (Wajib, min. 20 karakter)**:
     - Contoh panduan: *"Contoh: Tidak dapat masuk kerja hari ini karena sedang demam tinggi dan perlu istirahat."*
     - Indikator karakter dinamis: merah/amber jika `< 20` karakter (`Kurang X karakter lagi`), hijau/teal jika `>= 20` karakter (`Keterangan memenuhi syarat`).
   - Menampilkan catatan informasi singkat: *"Dengan mengirim form ini, status Anda hari ini otomatis tercatat sebagai Izin/Sakit tanpa perlu absen pulang."*
   - Tombol **`Kirim Izin Sekarang`** (aktif hanya jika keterangan `>= 20` karakter).

### 3.2 Tampilan Setelah Terkirim
- Di **`/m/absen`**: Menampilkan kartu status bahwa hari ini sudah tercatat **`IZIN`** atau **`SAKIT`** dan **tidak perlu melakukan absen pulang**.
- Di **`/m` (Beranda)**: Hero banner menampilkan **`Status: IZIN`** (atau `SAKIT`) dan badge status hari ini sesuai status tersebut.
- Di **`/m/riwayat`**: Tanggal hari ini pada kalender otomatis terisi indikator warna `Izin` (biru) / `Sakit` (oranye) beserta catatan lengkap.
- Di **`/admin` & `/admin/absensi`**: Langsung muncul pada log kehadiran hari ini dengan status `IZIN`/`SAKIT`, keterangan alasan dari karyawan, dan badge penanda *(Izin Langsung via Absen)* agar mudah dipantau Admin.
- Di **`/admin/laporan`**: Otomatis dihitung pada kolom **`Izin`** atau **`Sakit`** di rekap Excel/PDF bulanan.

---

## 4. Rancangan Teknis Backend & API

### 4.1 Pembaruan Endpoint `POST /api/employee/attendance` ([route.ts](file:///c:/absensi-outsorching/src/app/api/employee/attendance/route.ts))
Menambahkan dukungan tipe absensi baru `type: "LEAVE"` (selain `"CHECK_IN"` dan `"CHECK_OUT"`):
- **Validasi Input:**
  - `leaveStatus`: `"IZIN" | "SAKIT"` (default `"IZIN"`).
  - `notes`: wajib `trim().length >= 20`, jika kurang kembalikan HTTP `400` dengan pesan jelas (*"Keterangan izin wajib diisi dengan jelas minimal 20 karakter."*).
  - `photoDataUrl`: **tidak wajib** untuk `type === "LEAVE"`.
  - `latitude` / `longitude`: **opsional** untuk `type === "LEAVE"` (jika tersedia tetap disimpan di `checkInLat` / `checkInLng` untuk referensi lokasi, jika tidak tersedia tetap diizinkan lewat).
- **Validasi Aturan:**
  - Tetap cek `evaluateAndBindEmployeeDevice` (*anti-titip absen*).
  - Tetap cek apakah hari ini hari libur rutin jabatan (`getPositionHolidayToday`) dan cek apakah sudah ada catatan absensi hari ini (`existing`).
  - Khusus Security (rolling shift), jika `shiftId` dipilih atau pakai `user.shift`, tetap tercatat pada `shiftId`.
- **Penyimpanan Data (`attendances`):**
  - `status`: `"IZIN"` atau `"SAKIT"`
  - `checkInTime`: `null` (tidak dihitung jam kerja / tidak dianggap terlambat)
  - `checkOutTime`: `null` (tidak wajib absen pulang)
  - `checkInPhoto`: `null`
  - `notes`: `"[Izin Langsung] " + rawNotes` (atau `"[Sakit - Izin Langsung] " + rawNotes`)
  - `checkInDeviceId`, `checkInDeviceName`, `isDeviceMismatch`, `deviceOwnerUserId`, `deviceMismatchNote`: tetap dicatat sesuai evaluasi perangkat.

### 4.2 Opsional: Sinkronisasi ke Tabel `LeaveRequest`
Saat karyawan mengirim izin langsung lewat `/m/absen`, sistem dapat sekalian mencatat entri di `leave_requests` dengan `status: "APPROVED"`, `reviewNote: "Otomatis disetujui melalui opsi Izin Langsung di menu Absensi"` sehingga riwayatnya muncul juga di daftar `/m/izin` dan `/admin/izin`.

---

## 5. Daftar File yang Akan Diubah (Saat Eksekusi Nanti)

1. [src/app/api/employee/attendance/route.ts](file:///c:/absensi-outsorching/src/app/api/employee/attendance/route.ts) — Menangani `type: "LEAVE"`, validasi keterangan min. 20 karakter, melewatkan kewajiban selfie & radius, serta pencatatan ke `attendances` (dan opsional `leave_requests`).
2. [src/app/m/absen/page.tsx](file:///c:/absensi-outsorching/src/app/m/absen/page.tsx) — Menambahkan switcher mode **`Hadir Kerja`** vs **`Izin / Sakit`**, mematikan kamera saat mode Izin, penghitung karakter min. 20 karakter, dan tombol kirim izin.
3. [src/app/admin/absensi/page.tsx](file:///c:/absensi-outsorching/src/app/admin/absensi/page.tsx) *(penyesuaian ringan)* — Menampilkan keterangan izin langsung secara rapi pada kolom foto/catatan ketika `checkInPhoto` kosong karena status `IZIN`/`SAKIT`.

---

## 6. Poin Konfirmasi Sebelum Eksekusi

Sebelum mulai mengubah kode, mohon konfirmasi 3 hal singkat berikut:
1. **Pilihan Jenis Saat Izin:** Saat memakai opsi izin di halaman absensi, apakah karyawan boleh memilih **`Izin`** atau **`Sakit`** (agar terpisah di laporan bulanan Admin), atau cukup satu tombol status **`Izin`** saja?
2. **Syarat GPS Saat Izin:** Jika HP karyawan sedang di rumah/klinik dan kebetulan izin GPS browser dimatikan, apakah pengajuan izin **tetap boleh dikirim tanpa GPS** *(hanya mengandalkan keterangan min. 20 karakter)*, atau tetap wajib mengaktifkan GPS meski berada di luar radius BBPOM?
3. **Sinkronisasi ke Menu `/m/izin` & `/admin/izin`:** Apakah izin langsung dari halaman absen ini juga perlu dicatat ke riwayat menu **Izin (`/m/izin` & `/admin/izin`)** dengan keterangan *Disetujui Otomatis*, atau cukup tampil di daftar absensi & laporan bulanan saja?
