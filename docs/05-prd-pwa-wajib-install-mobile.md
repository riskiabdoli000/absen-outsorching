# Product Requirements Document (PRD)
## Fitur PWA (Progressive Web App) & Kewajiban Instalasi Aplikasi di HP Karyawan Outsourcing

- **Versi Dokumen:** 1.0
- **Tanggal:** 21 Desember 2026
- **Status:** Draft Rencana (Belum Dieksekusi)
- **Target Pengguna:** Karyawan Outsourcing (`/m/*`, `/login`, `/`) & Administrator (`/admin/*`)
- **Tech Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS, Service Worker + Web App Manifest, Prisma ORM, MySQL

---

## 1. Latar Belakang & Tujuan

Aplikasi Absensi Outsourcing Balai Besar POM di Palembang diakses setiap hari oleh karyawan lapangan (*Front Office, Cleaning Service, Driver, Security*) menggunakan ponsel pintar mereka. Apabila website hanya diakses melalui tab browser biasa, terdapat beberapa kendala di lapangan:

1. **Kemudahan Akses & Kebiasaan Pengguna:** Karyawan sering lupa alamat URL, menutup tab browser, atau membuka tautan berulang kali dari chat WhatsApp.
2. **Stabilitas *Device Binding*:** Berpindah-pindah browser atau membuka di *in-app browser* (misalnya browser bawaan WhatsApp) dapat membuat token perangkat (`localStorage` / cookie) tidak konsisten sehingga memicu peringatan *Perangkat Berbeda*.
3. **Pengalaman Layaknya Aplikasi Native:** Tampilan tanpa *address bar* browser (*standalone mode*), ikon resmi BPOM di *Home Screen*, serta akses kamera selfie dan GPS terasa lebih rapi, cepat, dan profesional.

**Tujuan Fitur:**
- Mengubah aplikasi web ini menjadi **Progressive Web App (PWA)** yang dapat diinstal langsung ke layar utama (*Home Screen / App Drawer*) HP Android maupun iOS.
- Menerapkan **Popup Wajib Install (*Mandatory Install Gate*)** ketika karyawan outsourcing pertama kali masuk ke aplikasi melalui browser biasa (belum berjalan dalam mode terinstal/`standalone`), sehingga karyawan **benar-benar menginstal dan memakai aplikasi melalui ikon terpasang**.

---

## 2. Ruang Lingkup & Kebijakan Peran

| Aspek | Kebijakan yang Diterapkan |
| :--- | :--- |
| **Target Wajib Install** | Akun **Karyawan Outsourcing** (`role === "OUTSOURCING"`) pada area mobile (`/m/*`) saat diakses menggunakan browser web biasa (non-standalone). |
| **Administrator (`/admin/*`)** | **Tidak diwajibkan** install (Admin umumnya mengakses dashboard monitoring, laporan Excel/PDF, dan tabel dari laptop/desktop), namun tetap boleh menginstal PWA secara sukarela dari menu browser jika diinginkan. |
| **Kondisi Sudah Terinstal** | Apabila aplikasi dibuka dari ikon yang sudah terpasang di layar utama HP (`display-mode: standalone` / iOS `navigator.standalone === true`), **popup wajib install tidak akan muncul** dan karyawan langsung masuk ke Beranda/Absensi secara normal. |
| **Sifat Popup** | **Wajib (*Blocking*)** — tidak terdapat tombol *"Tutup"*, *"Lewati"*, atau *"Nanti Saja"*. Halaman di belakang popup dikunci hingga proses instalasi dilakukan dan aplikasi dibuka dari ikon hasil instalasi. |

---

## 3. Arsitektur Teknis PWA

Agar browser modern (terutama Chrome/Edge di Android dan Safari di iOS) mengakui website ini sebagai aplikasi yang dapat diinstal (*installable PWA*), terdapat 4 komponen utama yang perlu disiapkan:

### 3.1 Ikon Aplikasi (`public/icons/`)
- Menghasilkan set ikon PNG resmi dari aset [logo-bpom.png](file:///c:/absensi-outsorching/public/assets/logo-bpom.png) dengan *padding* dan latar belakang rapi (tidak terpotong/gepeng):
  - `icon-192x192.png` (wajib untuk Web Manifest Android)
  - `icon-512x512.png` (wajib untuk splash screen Android)
  - `icon-maskable-512x512.png` (*adaptive icon* Android agar pas dalam bingkai bulat/squircle)
  - `apple-touch-icon.png` (`180x180`, ikon khusus iOS saat *Add to Home Screen*)

### 3.2 Web App Manifest (`src/app/manifest.ts`)
Menggunakan konvensi bawaan Next.js App Router (`MetadataRoute.Manifest`) yang otomatis disajikan di `/manifest.webmanifest`:
- `name`: `"Absensi Outsourcing — BBPOM Palembang"`
- `short_name`: `"Absensi BBPOM"`
- `description`: `"Aplikasi absensi mobile tenaga alih daya Balai Besar POM di Palembang."`
- `start_url`: `"/m"` (langsung menuju beranda mobile karyawan; jika sesi habis, proxy/middleware mengarahkan ke `/login`)
- `scope`: `"/"`
- `display`: `"standalone"`
- `orientation`: `"portrait"`
- `theme_color`: `"#007c92"` (selaras dengan tema Cyan-Teal aplikasi)
- `background_color`: `"#eef8fb"`
- `icons`: referensi ke `192x192`, `512x512`, dan `512x512 maskable`.

### 3.3 Metadata & Viewport ([src/app/layout.tsx](file:///c:/absensi-outsorching/src/app/layout.tsx))
Menambahkan konfigurasi PWA dan Apple Web App pada `metadata` dan `viewport`:
- `themeColor`: `"#007c92"`
- `appleWebApp`: `{ capable: true, statusBarStyle: "default", title: "Absensi BBPOM" }`
- `icons`: menyertakan `icon` dan `apple` icon.

### 3.4 Service Worker (`public/sw.js`) & Registrasi Client
Chrome Android mensyaratkan adanya **Service Worker aktif dengan handler `fetch`** agar event `beforeinstallprompt` dapat terpanggil:
- **Registrasi global** via komponen client kecil (`PwaRegistrar.tsx`) di [src/app/layout.tsx](file:///c:/absensi-outsorching/src/app/layout.tsx).
- **Kebijakan Cache yang Aman untuk Sistem Absensi:**
  - **JANGAN PERNAH men-cache** endpoint `/api/*` maupun halaman autentikasi (`/login`, `/api/auth/*`) — data absensi GPS, waktu server WIB, jadwal WFH/libur, dan status *device binding* **harus selalu `NetworkOnly` / real-time dari server**.
  - **Pre-cache & Stale-While-Revalidate** hanya untuk aset statis publik (`/assets/*`, `/icons/*`, `/manifest.webmanifest`).
  - Menyediakan fallback ringan bila jaringan benar-benar terputus agar browser tetap memenuhi kriteria *installability* tanpa merusak sesi absensi.

---

## 4. Alur & Perilaku Popup "Wajib Install"

### 4.1 Penangkapan Event Instalasi Global (`PwaInstallContext`)
Event `beforeinstallprompt` sering ditembakkan oleh browser sangat cepat saat halaman `/` atau `/login` pertama kali dimuat (sebelum karyawan selesai mengetik NIK dan password). Oleh karena itu:
- Listener `window.addEventListener("beforeinstallprompt", ...)` dipasang pada root layout ([src/app/layout.tsx](file:///c:/absensi-outsorching/src/app/layout.tsx)) melalui Provider global, lalu `e.preventDefault()` dipanggil dan object event (`deferredPrompt`) disimpan di state/context agar tetap siap dipakai begitu user masuk ke `/m/*`.
- Listener `window.addEventListener("appinstalled", ...)` mendeteksi saat proses instalasi berhasil dipicu.

### 4.2 Deteksi Lingkungan Perangkat (`usePwaStatus`)
Sistem mendeteksi 5 kondisi secara akurat:

| Kondisi | Cara Deteksi | Tampilan di Popup Wajib Install |
| :--- | :--- | :--- |
| **1. Sudah Terinstal (Standalone)** | `window.matchMedia("(display-mode: standalone)").matches` atau `(navigator as any).standalone === true` atau `document.referrer.startsWith("android-app://")` | **Popup TIDAK muncul.** User bebas memakai seluruh fitur absensi. |
| **2. Android (Prompt Otomatis Siap)** | `deferredPrompt !== null` | Menampilkan tombol utama **`Install Aplikasi Sekarang`** yang langsung membuka popup instalasi bawaan Android. |
| **3. Dibuka di In-App Browser (WhatsApp / IG / Line)** | User-Agent mengandung `WhatsApp`, `FBAN`, `FBAV`, `Instagram`, `Line`, atau `wv` (WebView) | Menampilkan peringatan bahwa *in-app browser* tidak mendukung instalasi aplikasi, beserta tombol **`Salin Link Aplikasi`** dan instruksi ketuk menu titik tiga (`⋮`) $\rightarrow$ **"Buka di Chrome / Browser"**. |
| **4. Android Chrome/Edge (Prompt Belum Tersedia / Pernah Ditolak)** | Android non-WebView dengan `deferredPrompt === null` | Menampilkan panduan cepat 3 langkah visual: Ketuk menu titik tiga (`⋮`) di pojok kanan atas Chrome $\rightarrow$ Pilih **"Tambahkan ke layar utama"** / **"Instal aplikasi"** $\rightarrow$ Buka aplikasi dari ikon di layar HP. |
| **5. iPhone / iPad (iOS Safari / Browser iOS)** | UA iOS (`/iPhone|iPad|iPod/i`) | Apple iOS tidak memiliki tombol prompt otomatis JS; sistem menampilkan panduan 3 langkah visual: **1.** Buka di Safari $\rightarrow$ **2.** Ketuk ikon **Bagikan (Share)** $\rightarrow$ **3.** Pilih **"Tambah ke Layar Utama" (Add to Home Screen)** lalu buka dari ikon tersebut. |

### 4.3 Pengalaman Pengguna Saat Proses Instalasi
1. Karyawan membuka website lewat browser Chrome di HP dan login di `/login`.
2. Begitu masuk ke area `/m/*` ([src/app/m/layout.tsx](file:///c:/absensi-outsorching/src/app/m/layout.tsx)), sistem memeriksa `isStandalone`:
   - Jika `false`, muncul **Overlay Modal Wajib Install** bertema Cyan-Teal Glassmorphism yang menutupi layar (tanpa tombol *close*).
   - Di sudut atas modal tetap tersedia tombol kecil **Keluar Akun** (jika ternyata Admin salah masuk ke akun karyawan atau ingin ganti akun).
3. Karyawan menekan tombol **`Install Aplikasi Sekarang`** $\rightarrow$ dialog konfirmasi native HP muncul (*"Instal Absensi BBPOM?"*) $\rightarrow$ klik **Instal**.
4. Jika user menekan *Batal / Dismiss* pada dialog native: modal tetap bertahan dengan pesan *"Instalasi dibatalkan. Anda wajib menginstal aplikasi agar dapat melanjutkan absensi."*
5. Setelah instalasi selesai: popup menampilkan pesan konfirmasi **"Aplikasi Berhasil Terpasang! Silakan tutup browser ini dan buka aplikasi 'Absensi BBPOM' dari Layar Utama HP Anda."**

> **Catatan Penting Integrasi dengan *Device Binding* (PRD 04):**
> - Pada Android Chrome, WebAPK hasil instalasi PWA umumnya berbagi `localStorage`/cookie dengan Chrome, namun pada **iOS Safari**, aplikasi PWA *standalone* memiliki penyimpanan (`localStorage` & cookie) yang **terpisah** dari tab browser Safari biasa.
> - Dengan mewajibkan karyawan masuk & menginstal **sebelum rutin absen**, kemudian login ulang sekali di dalam aplikasi *standalone* (khusus iOS), `boundDeviceId` akan tercatat permanen pada storage aplikasi terpasang. Jika user login di tab Safari biasa lalu pindah ke PWA standalone dan terkena deteksi *device mismatch* di iOS, Admin cukup melakukan *Reset Perangkat* satu kali atau pengikatan pertama diarahkan terjadi setelah mode `standalone`. Oleh karena itu, **wajib install di `/m` sebelum melakukan absen pertama** sangat selaras dengan fitur *Device Binding*.

---

## 5. Penyesuaian Desktop / Pengujian Lokal (Developer & Admin)

1. **Halaman Admin (`/admin/*`) & Desktop:** Gate wajib install **hanya dipasang di layout karyawan** ([src/app/m/layout.tsx](file:///c:/absensi-outsorching/src/app/m/layout.tsx)), sehingga Admin di browser laptop/PC tidak pernah terblokir.
2. **Akses Karyawan dari Browser Laptop (Testing Lokal):**
   - Jika developer menguji `/m/*` di laptop pada layar lebar atau saat menggunakan `localhost`, opsi penanggulangan di tahap implementasi:
     - Menyediakan opsi bypass khusus pengujian lokal (mis. hanya aktif jika `process.env.NEXT_PUBLIC_ALLOW_PWA_BYPASS === "true"` atau di mode `development` dengan parameter tertentu), **tetapi di mode produksi (`production`) bypass dimatikan** sehingga benar-benar wajib install di HP karyawan.
3. **Persyaratan HTTPS untuk Instalasi di HP Asli:**
   - Standar keamanan browser Chrome/Safari mewajibkan **HTTPS** agar Service Worker dan *Install Prompt* aktif.
   - Saat dijalankan via IP LAN (`http://192.168.x.x:3001`), HP akan menganggap origin tidak aman (*insecure origin*). Oleh karena itu, untuk uji coba instalasi langsung di HP sebelum deploy ke server HTTPS, disarankan memakai tunnel HTTPS sementara (seperti Cloudflare Tunnel / ngrok) atau langsung deploy ke domain HTTPS.

---

## 6. Opsi Pelacakan Status Instalasi di Panel Admin (Rekomendasi)

Agar Admin BBPOM dapat memantau apakah seluruh karyawan outsourcing sudah benar-benar menginstal aplikasi di HP masing-masing:

### 6.1 Perubahan Skema Database (Opsional di `prisma/schema.prisma`)
Menambahkan kolom pelacakan ringan pada model `User`:
- `pwaInstalledAt DateTime?` — waktu pertama kali user membuka aplikasi dalam mode `standalone`
- `pwaPlatform String? @db.VarChar(50)` — keterangan platform saat membuka PWA (mis. `android-standalone`, `ios-standalone`)

### 6.2 Endpoint Pelaporan Otomatis
- Endpoint baru `POST /api/employee/pwa-status`: dipanggil otomatis di latar belakang oleh [src/app/m/layout.tsx](file:///c:/absensi-outsorching/src/app/m/layout.tsx) **hanya ketika `isStandalone === true`**.
- Di halaman `/admin/karyawan`, Admin dapat melihat badge status **`PWA Terpasang`** atau **`Belum Install PWA`** per karyawan.

---

## 7. Daftar File Rencana Implementasi (Saat Eksekusi Nanti)

1. **Aset & Konfigurasi PWA:**
   - `public/icons/icon-192x192.png`, `public/icons/icon-512x512.png`, `public/icons/icon-maskable-512x512.png`, `public/icons/apple-touch-icon.png` (dibuat dari `logo-bpom.png`)
   - `public/sw.js` (Service Worker dengan network-only untuk `/api/*`)
   - `src/app/manifest.ts` (Web App Manifest dinamis Next.js)
2. **Komponen & Hook Client:**
   - `src/components/PwaProvider.tsx` (Context penangkap `beforeinstallprompt`, deteksi `standalone`, deteksi OS / *in-app browser*, dan registrasi `sw.js`)
   - `src/components/PwaInstallGate.tsx` (Popup modal **Wajib Install** blocking dengan tampilan Android prompt, fallback Chrome menu, WebView notice, dan panduan 3 langkah iOS)
   - Integrasi ke [src/app/layout.tsx](file:///c:/absensi-outsorching/src/app/layout.tsx) dan [src/app/m/layout.tsx](file:///c:/absensi-outsorching/src/app/m/layout.tsx)
3. **Pelacakan Admin (Jika Disetujui):**
   - [prisma/schema.prisma](file:///c:/absensi-outsorching/prisma/schema.prisma) (`pwaInstalledAt`, `pwaPlatform`)
   - `src/app/api/employee/pwa-status/route.ts`
   - Pembaruan badge status di [src/app/admin/karyawan/page.tsx](file:///c:/absensi-outsorching/src/app/admin/karyawan/page.tsx)

---

## 8. Poin Konfirmasi Sebelum Eksekusi

Sebelum mulai mengubah kode, mohon konfirmasi beberapa hal berikut:
1. **Kapan popup wajib install muncul?**
   - **Opsi A (Direkomendasikan):** Muncul tepat setelah karyawan berhasil login dan masuk ke area karyawan (`/m/*`), agar Admin yang membuka `/login` tidak terblokir dan pesan wajib install lebih terarah sesuai akun.
   - **Opsi B:** Muncul lebih awal sejak di halaman Welcome (`/`) dan Login (`/login`) khusus jika diakses dari browser HP (*mobile viewport*), tetap mengizinkan Admin lewat jika login sebagai Admin.
2. **Pelacakan di Dashboard Admin:** Apakah Admin perlu melihat kolom/badge **"Sudah Install PWA / Belum Install"** di halaman `/admin/karyawan`?
3. **Pengujian Lokal di Laptop:** Saat pengembangan/uji coba di browser laptop (`http://localhost:3001`), apakah ingin disediakan tombol kecil khusus mode *development* (otomatis hilang saat produksi HTTPS) agar Anda tetap bisa menguji tampilan mobile di browser PC tanpa harus menginstal PWA Chrome desktop?
