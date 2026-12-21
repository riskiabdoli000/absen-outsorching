"use client";

import { useId } from "react";

interface LogoDrawLoaderProps {
  size?: number;
  label?: string;
  sublabel?: string;
}

/**
 * Animasi loading berbasis gambar asli /icons/logo-project.png menggunakan
 * SVG Mask Reveal sehingga pita spiral dan jarum jam tergambar mulus dari
 * ujung bawah hingga utuh dengan warna gradien 3D asli logo.
 */
export default function LogoDrawLoader({
  size = 112,
  label = "Memverifikasi Akun...",
  sublabel = "BBPOM Palembang",
}: LogoDrawLoaderProps) {
  const rawId = useId();
  const maskId = `logo-draw-mask-${rawId.replace(/:/g, "")}`;

  return (
    <div className="flex flex-col items-center justify-center text-center select-none">
      <div
        className="relative flex items-center justify-center animate-logo-pulse"
        style={{ width: size, height: size }}
      >
        {/* Halo lembut Cyan-Teal di belakang logo */}
        <div
          aria-hidden="true"
          className="absolute inset-1 rounded-full bg-gradient-to-tr from-[#007c92]/20 via-[#20c5d8]/25 to-[#00f0b5]/20 blur-xl animate-pulse"
        />

        {/* SVG Reveal Mask di atas gambar asli logo-project.png */}
        <svg
          viewBox="0 0 1000 1000"
          className="relative z-10 w-full h-full drop-shadow-[0_10px_22px_rgba(0,124,146,0.22)]"
          role="img"
          aria-label="Animasi Logo Aplikasi Absensi"
        >
          <defs>
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="1000"
              height="1000"
            >
              <rect x="0" y="0" width="1000" height="1000" fill="#000000" />

              {/* Fase 1: Lingkaran spiral luar dari ujung bawah ke lengkungan kiri-bawah */}
              <path
                d="M 310 865 C 495 920 640 870 725 810 C 875 720 918 575 905 420 C 892 215 730 95 505 98 C 270 100 100 260 88 475 C 80 605 138 695 245 700"
                fill="none"
                stroke="#ffffff"
                strokeWidth="178"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={100}
                className="animate-logo-spiral"
              />

              {/* Fase 2: Lengan diagonal utama (/) naik ke ujung kanan atas */}
              <path
                d="M 225 700 C 320 705 395 650 468 580 L 725 340"
                fill="none"
                stroke="#ffffff"
                strokeWidth="178"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={100}
                className="animate-logo-main-hand"
              />

              {/* Fase 3: Lengan pendek kiri tengah (\) */}
              <path
                d="M 385 435 L 495 535"
                fill="none"
                stroke="#ffffff"
                strokeWidth="176"
                strokeLinecap="round"
                pathLength={100}
                className="animate-logo-short-hand"
              />
            </mask>
          </defs>

          {/* Ghost silhouette super halus agar user melihat alur yang sedang digambar */}
          <image
            href="/icons/logo-project.png"
            x="0"
            y="0"
            width="1000"
            height="1000"
            opacity="0.09"
          />

          {/* Logo asli berwarna gradien 3D penuh yang dibuka oleh SVG Mask */}
          <image
            href="/icons/logo-project.png"
            x="0"
            y="0"
            width="1000"
            height="1000"
            mask={`url(#${maskId})`}
          />
        </svg>
      </div>

      {label && (
        <p className="mt-4 text-sm font-extrabold text-[#0f2a33] tracking-tight">
          {label}
        </p>
      )}
      {sublabel && (
        <p className="mt-1 text-[11px] font-semibold text-[#007c92]">
          {sublabel}
        </p>
      )}
    </div>
  );
}
