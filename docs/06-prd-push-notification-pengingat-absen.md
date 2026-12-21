# Product Requirements Document (PRD)
## Push Notifikasi Pengingat Absensi di HP Karyawan Outsourcing

- **Versi Dokumen:** 1.0
- **Tanggal:** 21 Desember 2026
- **Status:** Draft Rencana (Menunggu Review Sebelum Eksekusi)
- **Target Pengguna:** Karyawan Outsourcing (`/m/profil`, PWA `/m/*`) & Administrator (`/admin/shift` / `/admin/pengaturan`)
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Web Push API (`web-push` + VAPID), Service Worker (`public/sw.js`), Prisma ORM, MySQL

---

## 1. Latar Belakang & Tujuan

Meskipun aplikasi absensi sudah terinstal sebagai PWA di HP karyawan, karyawan di lapangan tetap berisiko lupa melakukan check-in tepat waktu sebelum batas toleransi terlambat berakhir.

**Tujuan Fitur:**
1. Mengirimkan **Push Notifikasi langsung ke layar HP karyawan** (seperti notifikasi aplikasi native pada layar kunci / panel notifikasi Android & iOS) meskipun aplikasi atau browser sedang tertutup.
2. Menyediakan kartu khusus di halaman **Profil (`/m/profil`)** tepat di atas kartu **Ganti Kata Sandi** agar setiap karyawan dapat mengaktifkan dan memeriksa status push notifikasi di HP mereka.
3. Memberikan **pengingat otomatis sebelum jam kerja dimulai** (bawaan **30 menit sebelum jam masuk**, misal masuk pukul `07:30` maka notifikasi muncul pukul `07:00 WIB`).
4. Menyediakan **pengaturan rentang waktu notifikasi di panel Admin** agar Admin dapat mengubah berapa menit sebelum jam masuk notifikasi dikirimkan (misal 15, 30, 45, atau 60 menit).

---

## 2. Pengalaman Pengguna (UI / UX)

### 2.1 Kartu "Aktifkan Push Notifikasi" di `/m/profil`
- **Posisi:** Ditempatkan di halaman [src/app/m/profil/page.tsx](file:///c:/absensi-outsorching/src/app/m/profil/page.tsx) **tepat di atas kartu `Ganti Kata Sandi`**, menggunakan gaya kartu frosted glass Cyan-Teal (`.glass-card rounded-3xl`).
- **Informasi & Kontrol pada Kartu:**
  - Ikon lonceng (`BellRing` / `BellOff`) beserta judul **"Notifikasi Pengingat Absen"**.
  - Badge status interaktif:
    - **`Aktif`** (hijau/cyan) jika browser/PWA sudah mengizinkan dan subscription perangkat tersimpan di server.
    - **`Belum Aktif`** (abu/kuning) jika belum diaktifkan.
    - **`Diblokir`** (merah) disertai panduan singkat membuka izin notifikasi di pengaturan HP/Chrome jika user pernah menolak izin (*Denied*).
  - Keterangan jadwal dinamis sesuai pengaturan Admin & shift karyawan (contoh: *"Pengingat otomatis dikirim **30 menit sebelum jam masuk** (pukul 07:00 WIB untuk shift 07:30)"*).
  - Tombol aksi:
    - **`Aktifkan Push Notifikasi`** (saat belum aktif) $\rightarrow$ memicu prompt izin notifikasi OS/browser lalu mendaftarkan *push subscription* ke server.
    - **`Matikan Notifikasi`** / toggle + tombol kecil **`Tes Notifikasi`** (saat sudah aktif) agar karyawan dapat memastikan notifikasi langsung muncul di HP mereka.

### 2.2 Tampilan Notifikasi di HP Karyawan
Mengikuti format notifikasi sistem operasi seperti contoh referensi (ikon aplikasi + judul tebal + isi pesan + waktu):
- **Ikon Utama & Badge:** Logo BPOM ([icon-192x192.png](file:///c:/absensi-outsorching/public/icons/icon-192x192.png)).
- **Judul Notifikasi:** `"Pengingat Absen Masuk — BBPOM Palembang"`
- **Isi Pesan (Dinamis):**
  `"Halo [Nama], shift [Nama Shift] Anda dimulai pukul [07:30] WIB ([30] menit lagi). Jangan lupa lakukan absen masuk tepat waktu."`
- **Aksi Ketika Diklik (`notificationclick`):** Langsung membuka aplikasi PWA tepat ke halaman absensi (`/m/absen`).

### 2.3 Pengaturan Rentang Waktu di Panel Admin
Di panel Admin (tersedia di halaman pengaturan shift/sistem), Admin mendapatkan panel **"Pengaturan Push Notifikasi Pengingat Absen"**:
- **Switch Aktif/Nonaktif Pengingat Otomatis.**
- **Rentang Waktu Sebelum Jam Masuk (Menit):** Pilihan cepat (`15 menit`, `30 menit`, `45 menit`, `60 menit`) atau input angka kustom (mis. `5–120` menit sebelum jam masuk).
  - Contoh simulasi pratinjau langsung di UI Admin berdasarkan shift yang ada:
    - `Reguler (07:30)` $\rightarrow$ notifikasi keluar pukul **`07:00 WIB`**
    - `Cleaning Service (07:00)` $\rightarrow$ notifikasi keluar pukul **`06:30 WIB`**
    - `Security Shift Pagi (08:00)` $\rightarrow$ notifikasi keluar pukul **`07:30 WIB`**
    - `Security Shift Malam (20:00)` $\rightarrow$ notifikasi keluar pukul **`19:30 WIB`**
- **Statistik & Tombol Tes Kirim Admin:** Menampilkan jumlah karyawan yang sudah mengaktifkan push notifikasi serta tombol **"Kirim Tes Notifikasi"** ke perangkat terdaftar untuk uji coba.

---

## 3. Arsitektur Teknis Web Push (VAPID + Service Worker)

### 3.1 Mengapa Menggunakan Web Push API (`web-push` + VAPID)?
Notifikasi JavaScript biasa (`new Notification()`) hanya bekerja ketika tab website sedang dibuka di layar. Agar notifikasi muncul di *lockscreen* dan bar notifikasi HP ketika aplikasi sedang ditutup, sistem harus menggunakan standar **Web Push Protocol (RFC 8030 / VAPID)**:
1. Server memiliki pasangan kunci **VAPID** (`NEXT_PUBLIC_VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY`, disimpan di `.env`).
2. Browser/PWA karyawan meminta token *Push Subscription* (`endpoint`, `p256dh`, `auth`) menggunakan *VAPID Public Key* lalu menyimpannya ke MySQL.
3. Saat jadwal tiba, server mengirim payload terenkripsi via library **`web-push`** ke Push Service Google (FCM untuk Chrome/Android) atau Apple (APNs untuk iOS Safari PWA).
4. [public/sw.js](file:///c:/absensi-outsorching/public/sw.js) menangkap event `push` di latar belakang dan memanggil `self.registration.showNotification(...)`.

> **Catatan Platform:**
> - **Android Chrome / Edge:** Berfungsi di PWA terinstal maupun Chrome biasa (memerlukan HTTPS saat produksi, atau `localhost` saat dev).
> - **iPhone / iOS (16.4+):** Apple mensyaratkan Web Push **hanya aktif di dalam aplikasi PWA terinstal (`standalone`)**, sehingga terintegrasi langsung dengan kewajiban install PWA dari PRD 05.

---

## 4. Perubahan Skema Database (`prisma/schema.prisma`)

### 4.1 Model `PushSubscription` (`push_subscriptions`)
Menyimpan perangkat/browser yang berlangganan notifikasi (1 karyawan bisa memiliki subscription aktif di HP-nya; jika token kadaluarsa/HTTP 410 otomatis dihapus):
- `id`: `Int @id @default(autoincrement())`
- `userId`: `Int` (relasi ke `User`, `onDelete: Cascade`)
- `endpoint`: `String @db.Text`
- `endpointHash`: `String @unique @db.VarChar(64)` (SHA-256 dari `endpoint` agar unik dan dapat diindeks MySQL tanpa batas panjang `TEXT`)
- `p256dh`: `String @db.Text`
- `auth`: `String @db.VarChar(255)`
- `userAgent`: `String? @db.VarChar(255)`
- `createdAt`, `updatedAt`

### 4.2 Model `PushNotificationLog` (`push_notification_logs`)
Mencegah pengiriman notifikasi ganda pada hari yang sama:
- `id`: `Int @id @default(autoincrement())`
- `userId`: `Int` (relasi ke `User`, `onDelete: Cascade`)
- `date`: `DateTime @db.Date` (tanggal WIB)
- `type`: `String @db.VarChar(40)` (mis. `"CHECK_IN_REMINDER"`, `"CHECK_OUT_REMINDER"`)
- `sentAt`: `DateTime @default(now())`
- Constraint: `@@unique([userId, date, type])`

### 4.3 Model `NotificationSetting` (`notification_settings`) atau Kolom pada `Shift`
Menyimpan konfigurasi rentang waktu yang diatur Admin:
- `id`: `Int @id @default(1)`
- `isEnabled`: `Boolean @default(true)`
- `reminderMinutesBefore`: `Int @default(30)` *(default 30 menit sebelum jam masuk)*
- `checkOutReminderEnabled`: `Boolean @default(false)` *(opsional pengingat pulang)*
- `checkOutMinutesBefore`: `Int @default(0)`
- `updatedAt`: `DateTime @updatedAt`

*(Catatan: Dapat juga ditambahkan field `reminderMinutesBefore Int?` pada model `Shift` bila Admin ingin menimpa pengaturan khusus per shift tertentu.)*

---

## 5. Logika Penjadwalan & Pengecualian Pengiriman

### 5.1 Aturan Kapan Notifikasi Dikirim
Scheduler berjalan setiap **1 menit** (mengecek waktu WIB saat ini):
1. Ambil pengaturan aktif (`isEnabled` dan `reminderMinutesBefore`, misal `30` menit).
2. Untuk setiap karyawan `OUTSOURCING` aktif yang memiliki minimal 1 `PushSubscription`:
   - **Cek Hari Libur:** Jika hari ini (WIB) merupakan **Libur Nasional** (`INDONESIA_HOLIDAYS`) atau **Hari Libur Rutin Jabatan** (`Position.offDays`, misal **Sabtu & Minggu Front Office**), **LEWATI (jangan kirim notifikasi)**.
   - **Cek Status Hari Ini:** Jika karyawan sudah memiliki catatan absensi hari ini (`HADIR`, `TERLAMBAT`, `IZIN`, `SAKIT`, `CUTI`), **LEWATI**.
   - **Cek Riwayat Pengiriman:** Jika sudah ada log di `push_notification_logs` untuk `(userId, todayDate, "CHECK_IN_REMINDER")`, **LEWATI**.
   - **Hitung Jendela Waktu:**
     - Misal `shift.startTime = "07:30"` (`450` menit), `reminderMinutesBefore = 30` $\rightarrow$ `targetMinute = 420` (`07:00 WIB`).
     - Jika `currentWibMinute >= targetMinute` dan `currentWibMinute <= startMinute + lateToleranceMinutes` (agar tidak mengirim notifikasi masuk di sore hari jika server baru menyala siang hari), kirim push notifikasi lalu catat ke `push_notification_logs`.
   - **Penanganan Shift Lintas Hari / Security Rolling Shift:**
     - Untuk Security yang menggunakan rolling shift (`08:00` atau `20:00`), pengingat dikirim sesuai `user.shift` atau jendela waktu sebelum `08:00` / `20:00` jika belum absen.

### 5.2 Mekanisme Eksekusi Scheduler (2 Lapis)
1. **Built-in Node Scheduler (`src/instrumentation.ts` / singleton interval):** Saat server Next.js (`npm run dev` atau `npm run start` di VPS) berjalan, background interval mengecek jadwal setiap 60 detik secara otomatis tanpa perlu setup eksternal.
2. **HTTP Cron Endpoint (`/api/cron/push-reminders`):** Endpoint aman (dengan `CRON_SECRET` atau sesi Admin) agar bila nanti aplikasi dijalankan di lingkungan serverless (seperti Vercel Cron / cron-job.org / Windows Task Scheduler), jadwal tetap dapat dipicu tepat waktu.

---

## 6. Rencana Perubahan File (Saat Eksekusi Nanti)

1. **Dependensi & Konfigurasi Env:**
   - Install `web-push` dan `@types/web-push`.
   - Menambahkan/generate key VAPID (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) di `.env`.
2. **Database:**
   - Memperbarui [prisma/schema.prisma](file:///c:/absensi-outsorching/prisma/schema.prisma) (`PushSubscription`, `PushNotificationLog`, `NotificationSetting`).
3. **Service Worker & Backend Web Push:**
   - Memperbarui [public/sw.js](file:///c:/absensi-outsorching/public/sw.js) untuk menangani event `push` dan `notificationclick`.
   - Membuat helper `src/lib/web-push.ts` & `src/lib/push-reminder.ts` (pengecekan waktu WIB, pengecualian libur/izin, pembersihan subscription `410 Gone`).
   - Membuat API:
     - `GET / POST / DELETE /api/employee/push-subscription` (daftar, cek status, hapus langganan, dan kirim tes notifikasi karyawan)
     - `GET / PATCH / POST /api/admin/notifications` (ambil & ubah pengaturan rentang waktu di Admin + tes kirim)
     - `GET / POST /api/cron/push-reminders` (eksekusi pengecekan pengingat terjadwal)
   - Memasang scheduler ringan di `src/instrumentation.ts`.
4. **Antarmuka Pengguna:**
   - [src/app/m/profil/page.tsx](file:///c:/absensi-outsorching/src/app/m/profil/page.tsx): Menambahkan kartu **Aktifkan Push Notifikasi** tepat di atas kartu **Ganti Kata Sandi**.
   - Halaman Admin (`/admin/shift` atau `/admin/pengaturan`): Menambahkan kartu **Pengaturan Rentang Waktu Push Notifikasi**.

---

## 7. Poin Konfirmasi Sebelum Eksekusi

Sebelum mulai mengubah kode, mohon konfirmasi beberapa detail berikut:
1. **Lokasi Pengaturan di Admin:** Rentang waktu pengingat notifikasi (default 30 menit) lebih nyaman diletakkan di halaman **Shift & Jabatan (`/admin/shift`)** *(satu area dengan pengaturan jam masuk/pulang & jadwal libur)* atau di halaman **Pengaturan (`/admin/pengaturan`)**?
2. **Jenis Pengingat:** Apakah cukup pengingat **Absen Masuk** saja (misal 30 menit sebelum jam masuk), atau perlu ditambahkan opsi **Pengingat Absen Pulang** juga (yang bisa diaktifkan/matikan oleh Admin)?
3. **Rentang Waktu:** Apakah cukup **1 pengaturan global** (misal semua shift otomatis `X` menit sebelum jam masuk masing-masing shift), atau Admin perlu bisa mengatur angka menit yang **berbeda untuk tiap shift**?
