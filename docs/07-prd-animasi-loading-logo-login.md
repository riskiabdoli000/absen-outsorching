# Product Requirements Document (PRD)
## Animasi Loading Logo Spiral Interaktif Saat Proses Login

- **Versi Dokumen:** 1.0
- **Tanggal:** 21 Desember 2026
- **Status:** Disetujui untuk Eksekusi
- **Target Halaman:** Layar Login & Transisi Masuk (`/login`, `/`, [AuthFlowScreen.tsx](file:///c:/absensi-outsorching/src/components/AuthFlowScreen.tsx))
- **Aset Utama:** [logo-project.png](file:///c:/absensi-outsorching/public/icons/logo-project.png) (`1254 × 1254 px`)
- **Tech Stack:** Next.js 16 (React 19, TypeScript), SVG Mask Path-Draw Animation, Tailwind CSS v4

---

## 1. Latar Belakang & Tujuan

Ketika pengguna (karyawan outsourcing maupun Admin) menekan tombol **Masuk Sekarang** pada halaman login, sistem memproses verifikasi kredensial, mengikat atau mengecek perangkat (*Device Binding*), dan menavigasi ke halaman tujuan (`/m` atau `/admin`).

Agar proses tunggu tersebut terasa modern, rapi, bermakna, dan mencerminkan identitas visual aplikasi, animasi loading akan dibangun langsung dari [logo-project.png](file:///c:/absensi-outsorching/public/icons/logo-project.png) yang berbentuk **pita spiral melingkar seperti jam dengan tanda centang/jarum di bagian tengah**.

**Tujuan Utama:**
1. Menghadirkan animasi **menggambar bentuk logo dari bawah hingga utuh** mengikuti alur spiral dan jarum jam asli logo.
2. Mempertahankan **100% warna gradien 3D dan bayangan asli** dari `logo-project.png` menggunakan teknik **SVG Path-Reveal Masking** (bukan gambar vektor tiruan yang berbeda warna).
3. Menampilkan overlay loading yang mulus saat proses login berlangsung sehingga perpindahan ke halaman utama terasa halus dan premium.

---

## 2. Desain & Mekanisme Animasi (`LogoDrawLoader`)

### 2.1 Teknik SVG Mask Reveal
Komponen `LogoDrawLoader` merender `<svg viewBox="0 0 1000 1000">` yang berisi gambar asli `/icons/logo-project.png` (`<image href="/icons/logo-project.png" width="1000" height="1000" />`) dengan atribut `mask="url(#logo-draw-mask)"`:

- **Lapisan Mask (`<mask id="logo-draw-mask">`):**
  - Latar mask berwarna hitam (`#000000`) sehingga seluruh logo tersembunyi di awal frame (`0%`).
  - Tiga segmen path berwarna putih (`#ffffff`) dengan `strokeLinecap="round"` dan `strokeLinejoin="round"` digambar secara berurutan menggunakan animasi CSS `stroke-dashoffset`:
    1. **Fase 1 — Lingkaran Spiral Luar (dari Ujung Bawah):**
       Dimulai dari ujung pita bagian bawah (sekitar posisi jam 6), menyapu melingkar berlawanan arah jarum jam melewati sisi kanan $\rightarrow$ lengkungan atas $\rightarrow$ sisi kiri $\rightarrow$ turun menuju lengkungan bawah kiri.
    2. **Fase 2 — Lengan Utama Jarum / Centang (`/`):**
       Menyambung mulus dari lengkungan bawah-kiri naik secara diagonal ke ujung centang/jarum jam kanan-atas.
    3. **Fase 3 — Lengan Pendek Jarum Kiri (`\`):**
       Menggambar lengan pendek kiri-tengah mengarah ke titik temu jarum jam sehingga seluruh siluet `logo-project.png` terbentuk utuh 100%.

### 2.2 Timeline & Siklus Loop Halus
Jika proses jaringan ke server lebih cepat dari durasi animasi, overlay dipertahankan minimal **~1,3 detik** agar animasi gambar logo terlihat selesai sampai utuh sebelum berpindah halaman. Jika jaringan lebih lambat, animasi melakukan jeda lembut pada kondisi utuh lalu mengulang siklus (*loop*) dengan rapi:
- **`0% – 55%`:** Menggambar lengkungan spiral luar dari bawah hingga sisi kiri bawah.
- **`55% – 80%`:** Menyambung naik menggambar jarum diagonal utama (`/`).
- **`80% – 90%`:** Menggambar jarum pendek (`\`) hingga logo utuh sempurna.
- **`90% – 100%`:** Efek *soft Cyan-Teal glow pulse* saat logo utuh sebelum siklus berikutnya atau transisi selesai.

### 2.3 Tampilan Overlay Loading Login
- Muncul menutupi layar login dengan latar frosted glass ringan (`bg-[#f3fafc]/85 backdrop-blur-md`) agar selaras dengan tema Cyan-Teal aplikasi.
- Di tengah kartu kaca:
  - Komponen animasi `LogoDrawLoader` (`w-28 h-28`) + lingkaran *halo* lembut di belakangnya.
  - Teks status dinamis: **"Memverifikasi Akun..."** lalu berubah ke **"Menyiapkan Dashboard..."** sesaat sebelum redirect ke `/m` atau `/admin`.

---

## 3. Rencana Implementasi File

1. **Baru — `src/components/LogoDrawLoader.tsx`:**
   - Komponen reusable animasi SVG mask reveal untuk `logo-project.png`, mendukung ukuran kustom (`size`) dan label teks status.
2. **Diperbarui — [src/app/globals.css](file:///c:/absensi-outsorching/src/app/globals.css):**
   - Menambahkan `@keyframes` untuk masing-masing segmen `stroke-dashoffset` (`logoDrawSpiral`, `logoDrawMainHand`, `logoDrawShortHand`) serta *subtle halo pulse* dengan performa GPU yang mulus (`prefers-reduced-motion` tetap aman).
3. **Diperbarui — [src/components/AuthFlowScreen.tsx](file:///c:/absensi-outsorching/src/components/AuthFlowScreen.tsx):**
   - Memasang overlay `LogoDrawLoader` ketika `loading === true` saat submit form login, memastikan durasi tampil minimal (~1.35 detik) saat login berhasil agar animasi pembentukan logo terlihat utuh sebelum `router.push(...)` ke `/m` atau `/admin`.
4. **Verifikasi:**
   - Pemeriksaan koordinat path terhadap `public/icons/logo-project.png` agar tidak ada bagian pita yang terpotong/terlewat.
   - Uji `npx tsc --noEmit` dan `npm run build` lulus tanpa error.
