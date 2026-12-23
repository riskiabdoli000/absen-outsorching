# Product Requirements Document (PRD)
## Rolling Shift Bebas Security (2 Pagi – 2 Malam – 2 Libur), Proteksi Lepas Piket Lintas Malam, & Monitoring Admin

- **Versi Dokumen:** 2.0 (Pure Rolling Tanpa Pengikatan Regu per Individu)
- **Tanggal:** 23 Desember 2026
- **Status:** Eksekusi
- **Target Pengguna:** Personel Security (6 orang), Admin Pengelola (`/admin`, `/admin/absensi`, `/admin/laporan`), dan Aplikasi Karyawan (`/m`, `/m/absen`, `/m/riwayat`)
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Prisma ORM, MySQL

---

## 1. Latar Belakang & Prinsip Sistem

Terdapat **6 personel Security** di BBPOM Palembang dengan kebutuhan jaga harian **2 orang Shift Pagi (`08:00–20:00`)**, **2 orang Shift Malam (`20:00–08:00`)**, dan **2 orang Libur**. Karena personel dapat bergantian/tukar jaga secara dinamis, Admin **tidak perlu mengatur atau mematok siapa bagian Shift Pagi, Malam, atau Libur**.

Sistem mengetahui shift Security berdasarkan **pilihan personel sendiri saat Absen Masuk** di `/m/absen` (dengan sorotan default mengikuti jam WIB saat itu: pagi ke Shift Pagi, sore/malam ke Shift Malam, serta tab **Libur** jika sedang tidak bertugas).

### Masalah Lintas Hari (`22 → 23`) yang Diselesaikan
Saat Security masuk Shift Malam tanggal `22` pukul `20:00` dan absen pulang tanggal `23` pukul `08:00`:
- Catatan 12 jam kerja tersimpan utuh pada tanggal masuk (`22`).
- Sebelumnya, tanggal `23` terlihat kosong di monitoring Admin bahkan berisiko ditandai **`ALPHA`** oleh `auto-alpha` apabila personel tersebut masuk jadwal lepas piket/libur dan tidak menekan tombol `Libur` lagi pada tanggal `23`.

---

## 2. Solusi & Aturan Bisnis

1. **Bebas Label Shift Tetap:**
   - Di profil karyawan, halaman Admin (`/admin/karyawan`, `/admin/shift`), maupun beranda/absen mobile (`/m`, `/m/absen`), Security **tidak** diikat ke Regu/Shift tetap per individu—semua berstatus **Rolling Shift (Pagi / Malam)**.
2. **Proteksi Anti-Alpha Lepas Piket Lintas Malam (`src/lib/auto-alpha.ts`):**
   - Jika pada hari sebelumnya (`D - 1`) personel Security baru menyelesaikan **Shift Malam (`isOvernight: true`)** dengan `checkOutTime` tercatat (misal pulang pukul `08:00` pada pagi `D`), dan pada hari `D` ia tidak absen masuk lagi, sistem **tidak menandai hari `D` sebagai `ALPHA`**.
3. **Pengaman Kuota Harian 4 Penjaga (`2 Pagi + 2 Malam`):**
   - Karena dari 6 personel Security setiap hari memang hanya 4 orang yang bertugas (2 Pagi + 2 Malam) dan 2 orang Libur: jika pada tanggal `D` sudah terdapat **≥ 4 personel Security** berstatus kerja/izin (`HADIR`, `TERLAMBAT`, `IZIN`, `SAKIT`, `CUTI`), maka sisa personel Security pada hari tersebut **tidak otomatis ditandai `ALPHA`** (dan di ringkasan dashboard hari ini otomatis dihitung sebagai **Libur**, bukan **Belum Absen**).
4. **Monitoring & Riwayat Lintas Hari:**
   - **Admin Monitoring (`/admin/absensi`)**: Menampilkan panel **"Lepas Piket Shift Malam (Pulang Pagi / Lintas Hari)"** (`overnightCarryOvers`) untuk periode yang difilter serta penanda `+1 hr` pada jam pulang lintas tanggal—sehingga personel yang pulang jam `08:00` pagi tanggal `23` tetap tampak aktif di Monitoring tanggal `23` tanpa menggandakan hitungan hari kerja bulanan.
   - **Mobile (`/m`, `/m/absen`, `/m/riwayat`)**: Menampilkan info saat pagi hari baru saja menyelesaikan Shift Malam kemarin, serta penanda `+1 hari` & info lepas piket di kalender riwayat.

---

## 3. Verifikasi
1. `npx prisma db push` & `npx prisma generate` sinkron tanpa tabel roster tetap.
2. Simulasi `22 → 23`: masuk Malam tgl 22, pulang pagi tgl 23 jam `08:00` → muncul di panel Lepas Piket pada filter tanggal 23, aman dari Auto-Alpha, dan kuota 4 penjaga mencegah 2 personel libur terkena Alpha.
3. `npm run lint` (`tsc --noEmit`) dan `npm run build` lulus tanpa error.
