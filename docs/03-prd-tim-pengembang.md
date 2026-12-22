# Product Requirements Document (PRD)
## Fitur Kartu & Halaman Tim Pengembang (`/m/profil` → `/m/pengembang`)

- **Versi Dokumen:** 1.0
- **Tanggal:** 19 Desember 2026
- **Status:** Draft Rencana (Menunggu Konfirmasi Data Tim & Implementasi)
- **Target Pengguna:** Karyawan Outsourcing (`/m/*`)
- **Tech Stack & Tema:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Tema **Cyan–Teal & Frosted Glassmorphism**

---

## 1. Latar Belakang & Tujuan

Untuk memberikan transparansi, identitas pembuat sistem, serta saluran informasi mengenai pihak pengembang aplikasi **Absensi Outsourcing BBPOM Palembang**, dibutuhkan titik masuk (**Card Tim Pengembang**) di halaman Profil pengguna mobile (`/m/profil`) yang mengarah ke halaman khusus **Tim Pengembang** (`/m/pengembang`) dengan tampilan visual modern, dekoratif, dan seragam dengan tema aplikasi mobile.

---

## 2. Alur Navigasi & Penempatan

### 2.1 Titik Masuk di Halaman Profil (`/m/profil`)
- **File Target:** `src/app/m/profil/page.tsx`
- **Posisi:** Diletakkan tepat **di bawah card `Ganti Kata Sandi`** dan **di atas tombol `Keluar dari Akun`**.
- **Desain Komponen Card:**
  - Menggunakan gaya `.glass-card rounded-3xl p-4` agar seragam dengan kartu `Penempatan & Shift Kerja` dan `Ganti Kata Sandi`.
  - Isi kartu (clickable `<Link href="/m/pengembang">`):
    - **Kiri:** Ikon bertema Cyan–Teal (`bg-[#e6f7fa] text-[#007c92]`, mis. ikon `Code2` / `Users`) + judul **"Tim Pengembang"** + subteks singkat *"Kenali pengembang & informasi aplikasi"*.
    - **Kanan:** Ikon panah (`ChevronRight`) + efek *hover* (`hover:bg-white/60 active:scale-[0.99] transition`).

### 2.2 Halaman Tujuan (`/m/pengembang`)
- **File Target:** `src/app/m/pengembang/page.tsx`
- **Layout Wrapper:** Berada di dalam `src/app/m/layout.tsx` (`MobileLayout`) sehingga tetap memakai bingkai mobile (`max-w-[430px]`), latar belakang radial mist Cyan–Teal (`#dff2f7` / `#f3fafc`), dan *floating notched bottom navigation*.
- **Penyesuaian Navigasi & Transisi (`src/app/m/layout.tsx`):**
  - Tab **Profil** pada bottom navigation tetap dalam kondisi **aktif** saat berada di `/m/pengembang` (`pathname.startsWith("/m/profil") || pathname.startsWith("/m/pengembang")`).
  - Animasi geser halaman: berpindah dari `/m/profil` ke `/m/pengembang` memakai arah *forward* (geser ke kiri), dan kembali ke `/m/profil` memakai arah *backward* (geser ke kanan).

---

## 3. Spesifikasi Visual & Elemen Halaman `/m/pengembang`

Halaman dirancang menggunakan tema **Cyan–Teal & Frosted Glassmorphism** (`/m/*`) dengan tambahan elemen dekoratif agar tampil menarik dan tidak monoton:

### 3.1 Top Bar & Tombol Kembali
- Tombol kembali berbentuk *pill* kaca (`← Kembali`) menuju `/m/profil` di kiri atas.
- Judul halaman **"Tim Pengembang"** dan lencana kecil *"Credits"* di kanan atas.

### 3.2 Hero Banner Dekoratif
- Kartu utama gradasi Cyan–Teal (`from-[#006b7f]/95 via-[#009cb3]/92 to-[#20c5d8]/92`) dengan:
  - Lencana aplikasi: **Absensi Tenaga Alih Daya • BBPOM Palembang**.
  - Judul & kalimat apresiasi singkat mengenai pengembangan sistem.
  - **Hiasan Visual:** Garis kilau *specular* atas, lingkaran glow lembut (`blur-2xl`), pola titik (*dot-grid*) tipis transparan, serta aksen ikon dekoratif (`Sparkles` / `Code2`).

### 3.3 Kartu Profil Pengembang (Komponen Inti)
Setiap anggota tim pengembang ditampilkan dalam kartu `.glass-card rounded-[1.75rem]` yang disusun vertikal (atau *grid* responsif jika ringkas) dengan struktur:

1. **Hiasan Kartu & Bingkai Gambar:**
   - Pita/aksen sudut (*corner ribbon* / *top accent strip*) Cyan–Teal lembut dan pola lingkaran dekoratif di belakang foto profil.
   - **Gambar / Foto Pengembang:** Foto berbentuk lingkaran atau *squircle* (`rounded-2xl` / `rounded-full`) dengan cincin gradasi Cyan–Teal dan bingkai putih (`ring-2 ring-white shadow-md`).
   - Lencana peran (*role badge*) kecil, misalnya `Fullstack Developer`, `UI/UX Designer`, dll.
2. **Nama Pengembang:**
   - Tipografi tegas `#0f2a33` (`font-extrabold text-base`).
3. **Deskripsi Singkat:**
   - 1–3 baris penjelasan peran/kontribusi dan kutipan/tagline singkat berwarna `#567079` (`text-xs leading-relaxed`).
4. **Ikon Sosial Media (Menggunakan Aset `public/assets/sosial-media/`):**
   - Menampilkan ikon dari folder `public/assets/sosial-media/`:
     - `/assets/sosial-media/instagram.png`
     - `/assets/sosial-media/linkedin.png`
   - Dibungkus tombol *glass-tile* membulat/pill (`target="_blank" rel="noreferrer"`) dengan label/tooltip aksesibel, efek hover terangkat (`hover:-translate-y-0.5 hover:bg-white/80`), dan dukungan menyembunyikan ikon jika tautan anggota tertentu kosong.

### 3.4 Bagian Penutup Dekoratif (Informasi Teknologi)
- Kartu ringkas `.glass-card` di bagian bawah berisi **Teknologi yang Digunakan** (*pill* `Next.js 16`, `TypeScript`, `Tailwind CSS`, `Prisma ORM`, `MySQL`) serta catatan versi aplikasi (`v1.0 • PT Dapensi Trio Usaha`).

---

## 4. Manajemen Aset & Struktur Data

### 4.1 Aset yang Sudah Tersedia
Hasil pemeriksaan pada folder `public/assets/sosial-media/`:
- `public/assets/sosial-media/instagram.png`
- `public/assets/sosial-media/linkedin.png`

### 4.2 Kebutuhan Data & Foto Pengembang (Untuk Tahap Implementasi)
Disarankan menyimpan daftar data pengembang secara terstruktur (mis. `src/data/developers.ts` atau konstanta terpusat di halaman) dengan skema berikut:

```ts
export interface DeveloperMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  photo: string; // path gambar di public/assets/...
  socials: {
    instagram?: string;
    linkedin?: string;
  };
}
```

> **Catatan Aset Foto Pengembang:**
> Jika foto anggota tim berbeda dari ikon sosial media, foto dapat diletakkan di `public/assets/pengembang/` (mis. `public/assets/pengembang/nama.jpg`), atau jika nama/foto/link sosial media belum ditentukan saat implementasi, sistem dapat memakai *placeholder* rapi yang mudah diganti di satu file data.

---

## 5. Rencana Implementasi Teknis

| Langkah | File | Deskripsi Pekerjaan |
| :---: | :--- | :--- |
| **1** | `public/assets/pengembang/` *(opsional)* | Menempatkan file foto profil pengembang (jika sudah disiapkan user). |
| **2** | `src/app/m/pengembang/page.tsx` | Membuat halaman **Tim Pengembang** mobile-first bertema Cyan–Teal & Frosted Glassmorphism lengkap dengan hero dekoratif, kartu profil (gambar, nama, deskripsi singkat, ikon `instagram.png` & `linkedin.png`), dan ornamen hiasan. |
| **3** | `src/app/m/layout.tsx` | Memperbarui deteksi tab aktif **Profil** dan urutan transisi slide agar navigasi `/m/profil` ↔ `/m/pengembang` bergerak mulus. |
| **4** | `src/app/m/profil/page.tsx` | Menambahkan card **Tim Pengembang** tepat di bawah card **Ganti Kata Sandi** yang mengarah ke `/m/pengembang`. |
| **5** | Verifikasi Build | Menjalankan `npx tsc --noEmit` dan `npm run build` untuk memastikan nol error. |

---

## 6. Pertanyaan / Masukan Sebelum Eksekusi Kode

1. Berapa jumlah anggota **Tim Pengembang** yang ingin ditampilkan di halaman `/m/pengembang`?
2. Siapa **Nama**, **Peran/Jabatan**, **Deskripsi Singkat**, serta link **Instagram** dan **LinkedIn** masing-masing?
3. File foto profil pengembang apa yang ingin dipasang (apakah akan diunggah ke folder `public/assets/pengembang/`, atau sementara memakai avatar/placeholder terlebih dahulu)?
