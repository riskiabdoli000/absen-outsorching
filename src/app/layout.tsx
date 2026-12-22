import type { Metadata, Viewport } from "next";
import { PwaProvider } from "@/components/PwaProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kito Hadir — Absensi BBPOM Palembang",
  description:
    "Kito Hadir: Sistem absensi mobile untuk tenaga alih daya Balai Besar POM di Palembang dan dashboard monitoring admin.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kito Hadir",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/icons/icon-192x192.png", type: "image/png" }],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#007c92",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="font-sans bg-slate-50 text-slate-900 antialiased">
        <PwaProvider>{children}</PwaProvider>
      </body>
    </html>
  );
}
