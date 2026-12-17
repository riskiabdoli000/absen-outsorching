"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HelpCircle,
  Lock,
  LogIn,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";

const TEST_ACCOUNTS = [
  {
    label: "Front Office (Reguler) — Winda Ayu Pratiwi, A.Md.",
    nik: "1671086707970003",
    pass: "bbpom123",
    style:
      "bg-teal-50/80 hover:bg-teal-100/80 border-teal-200/70 text-teal-900",
    subColor: "text-teal-700",
  },
  {
    label: "Cleaning Service (Reguler) — Meldiana",
    nik: "1671024905870019",
    pass: "bbpom123",
    style: "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800",
    subColor: "text-slate-600",
  },
  {
    label: "Driver (Reguler) — Edi Oktavian Pajri",
    nik: "1608010910840004",
    pass: "bbpom123",
    style: "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800",
    subColor: "text-slate-600",
  },
  {
    label: "Security Shift Pagi — Rizal Effendi",
    nik: "1671122210790005",
    pass: "bbpom123",
    style: "bg-sky-50/80 hover:bg-sky-100/80 border-sky-200/70 text-sky-900",
    subColor: "text-sky-700",
  },
  {
    label: "Security Shift Malam — Rico Rivaldo",
    nik: "1671140109850007",
    pass: "bbpom123",
    style:
      "bg-indigo-50/80 hover:bg-indigo-100/80 border-indigo-200/70 text-indigo-900",
    subColor: "text-indigo-700",
  },
  {
    label: "Admin Dashboard (Web Desktop)",
    nik: "ADMIN001",
    pass: "admin123",
    style:
      "bg-amber-50/80 hover:bg-amber-100/80 border-amber-200/70 text-amber-900",
    subColor: "text-amber-800",
  },
];

interface AuthFlowScreenProps {
  initialMode: "welcome" | "login";
}

export default function AuthFlowScreen({ initialMode }: AuthFlowScreenProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"welcome" | "login">(initialMode);
  const [showGuide, setShowGuide] = useState(false);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHelper, setShowHelper] = useState(false);

  useEffect(() => {
    const handlePopState = () => {
      setMode(window.location.pathname === "/login" ? "login" : "welcome");
      setError(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function switchMode(nextMode: "welcome" | "login") {
    if (nextMode === mode) return;
    setError(null);
    setShowGuide(false);
    setMode(nextMode);
    const targetUrl = nextMode === "login" ? "/login" : "/";
    if (window.location.pathname !== targetUrl) {
      window.history.pushState(null, "", targetUrl);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal.");
        setLoading(false);
        return;
      }

      if (data.user.role === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/m");
      }
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
      setLoading(false);
    }
  }

  function fillCredentials(id: string, pw: string) {
    setIdentifier(id);
    setPassword(pw);
    setError(null);
  }

  const isLogin = mode === "login";

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center sm:p-4">
      {/* Mobile-first App Frame */}
      <div className="w-full max-w-[430px] min-h-screen sm:min-h-[800px] sm:h-[800px] bg-white sm:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col relative border border-slate-200/80">
        {/* Top Hero Image Section (Morphs Height Smoothly) */}
        <div
          className={`relative bg-slate-900 flex flex-col items-center justify-center px-6 shrink-0 transition-[height,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isLogin ? "h-[215px] pb-6 pt-6" : "h-[435px] sm:h-[455px] pb-12"
          }`}
        >
          <img
            src="/assets/gambar-login.jpg"
            alt="Gedung BBPOM Palembang"
            className={`absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isLogin ? "scale-105" : "scale-100"
            }`}
          />
          <div
            className={`absolute inset-0 bg-gradient-to-b from-slate-900/60 via-slate-900/40 to-slate-900/75 transition-opacity duration-500 ${
              isLogin ? "opacity-95" : "opacity-85"
            }`}
          />

          {/* Top Bar Back Button (Fades in cleanly in login mode) */}
          <div
            className={`absolute top-5 left-5 z-20 transition-all duration-300 ease-out ${
              isLogin
                ? "opacity-100 translate-x-0 pointer-events-auto"
                : "opacity-0 -translate-x-3 pointer-events-none"
            }`}
          >
            <button
              type="button"
              onClick={() => switchMode("welcome")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white text-xs font-semibold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali
            </button>
          </div>

          {/* Shared Center Logo & Brand (Morphs Size Smoothly) */}
          <div
            className={`relative z-10 flex flex-col items-center text-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isLogin ? "translate-y-2" : "translate-y-0"
            }`}
          >
            <div
              className={`rounded-full bg-white shadow-xl flex items-center justify-center border-white/40 overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isLogin
                  ? "w-14 h-14 p-2 border-2 mb-2.5"
                  : "w-22 h-22 p-3 border-4 mb-4"
              }`}
            >
              <img
                src="/assets/logo-bpom.png"
                alt="Logo Badan POM"
                className="w-full h-full object-contain"
              />
            </div>

            <h2
              className={`font-extrabold text-white tracking-wider drop-shadow-md uppercase transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isLogin ? "text-base" : "text-2xl"
              }`}
            >
              {isLogin ? "Absensi Outsourcing" : "BBPOM PALEMBANG"}
            </h2>
            <p
              className={`font-medium text-white/90 drop-shadow transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isLogin ? "text-[11px] mt-0.5" : "text-sm mt-1"
              }`}
            >
              {isLogin
                ? "PT Dapensi Trio Usaha • BBPOM Palembang"
                : "Absensi Tenaga Alih Daya"}
            </p>
          </div>
        </div>

        {/* Bottom Curved White Sheet (Glides Upward Together With Hero Shrink) */}
        <div className="relative flex-1 bg-white flex flex-col">
          {/* Smooth Convex Dome Curve */}
          <svg
            viewBox="0 0 430 44"
            preserveAspectRatio="none"
            className="absolute -top-9 left-0 w-full h-10 text-white fill-current pointer-events-none z-10"
          >
            <path d="M0,44 C120,0 310,0 430,44 L430,44 L0,44 Z" />
          </svg>

          {/* Scrollable Body for Sheet Content */}
          <div className="relative flex-1 overflow-y-auto px-6 pt-2 pb-7">
            <div className="relative min-h-full flex flex-col justify-between">
              {/* PANEL 1: WELCOME CONTENT */}
              <div
                aria-hidden={isLogin}
                className={`text-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isLogin
                    ? "opacity-0 -translate-y-4 pointer-events-none absolute inset-x-0 top-0"
                    : "opacity-100 translate-y-0 relative pt-2"
                }`}
              >
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">
                  WELCOME
                </h1>
                <p className="text-sm text-slate-500 mt-2.5 leading-relaxed max-w-[290px] mx-auto">
                  Catat kehadiran lebih mudah dan akurat
                  <br />
                  PT Dapensi Trio Usaha &bull; BBPOM Palembang
                </p>

                <div className="mt-8 space-y-3 max-w-[280px] mx-auto">
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="w-full py-3.5 px-6 rounded-full bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white font-semibold text-sm shadow-lg shadow-slate-900/20 transition"
                  >
                    Login
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGuide(true)}
                    className="w-full py-3.5 px-6 rounded-full bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 font-semibold text-sm border border-slate-200 shadow-xs transition flex items-center justify-center gap-1.5"
                  >
                    <HelpCircle className="w-4 h-4 text-slate-500" />
                    Panduan Akun
                  </button>
                </div>
              </div>

              {/* PANEL 2: LOGIN FORM CONTENT */}
              <div
                aria-hidden={!isLogin}
                className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isLogin
                    ? "opacity-100 translate-y-0 relative delay-75"
                    : "opacity-0 translate-y-6 pointer-events-none absolute inset-x-0 top-0"
                }`}
              >
                <div className="text-center mb-5">
                  <h1 className="text-xl font-extrabold text-slate-900">
                    Masuk ke Akun
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    Masukkan NIK (16 digit) atau Email yang terdaftar
                  </p>
                </div>

                {error && (
                  <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 ml-1">
                      NIK atau Email
                    </label>
                    <div className="relative">
                      <UserCheck className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Contoh: 1671086707970003"
                        required
                        autoComplete="username"
                        tabIndex={isLogin ? 0 : -1}
                        className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 focus:bg-white transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 ml-1">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        required
                        autoComplete="current-password"
                        tabIndex={isLogin ? 0 : -1}
                        className="w-full pl-11 pr-12 py-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 focus:bg-white transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        tabIndex={isLogin ? 0 : -1}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1.5"
                        aria-label="Lihat kata sandi"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    tabIndex={isLogin ? 0 : -1}
                    className="w-full py-3.5 px-6 rounded-full bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white font-semibold text-sm shadow-lg shadow-slate-900/20 flex items-center justify-center gap-2 transition disabled:opacity-60 mt-2"
                  >
                    <LogIn className="w-4 h-4" />
                    {loading ? "Memverifikasi..." : "Masuk Sekarang"}
                  </button>
                </form>

                {/* Info Akun Uji Coba (Collapsible) */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowHelper((prev) => !prev)}
                    tabIndex={isLogin ? 0 : -1}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 transition"
                  >
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-teal-600" />
                      Akun Awal (Testing)
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      {showHelper ? "Tutup" : "Pilih Akun"}
                      {showHelper ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>

                  {showHelper && (
                    <div className="mt-2.5 space-y-2 text-xs max-h-52 overflow-y-auto pr-0.5">
                      {TEST_ACCOUNTS.map((acc) => (
                        <button
                          key={acc.nik}
                          type="button"
                          onClick={() => fillCredentials(acc.nik, acc.pass)}
                          className={`w-full text-left p-2.5 rounded-2xl border transition ${acc.style}`}
                        >
                          <div className="font-semibold leading-snug">
                            {acc.label}
                          </div>
                          <div className={`mt-0.5 text-[11px] ${acc.subColor}`}>
                            NIK: <span className="font-mono">{acc.nik}</span>{" "}
                            &bull; Pass:{" "}
                            <span className="font-mono">{acc.pass}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <p className="text-center text-[11px] text-slate-400 mt-5">
                &copy; {new Date().getFullYear()} PT Dapensi Trio Usaha
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Panduan Singkat */}
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-[380px] w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Panduan Masuk Aplikasi
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <p>
                <strong>1. Karyawan Outsourcing:</strong> Masuk menggunakan{" "}
                <strong>NIK (16 digit)</strong> atau email yang terdaftar.
                Password awal default adalah{" "}
                <span className="font-mono font-semibold text-slate-800">
                  bbpom123
                </span>
                .
              </p>
              <p>
                <strong>2. Izin Kamera & GPS:</strong> Saat melakukan absen
                masuk/pulang, pastikan izin lokasi dan kamera pada browser HP
                aktif.
              </p>
              <p>
                <strong>3. Admin:</strong> Gunakan akun administrator untuk
                memantau kehadiran, mengelola karyawan, shift, dan persetujuan
                izin.
              </p>
            </div>

            <button
              type="button"
              onClick={() => switchMode("login")}
              className="w-full py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-center text-xs font-bold transition"
            >
              Lanjut ke Halaman Login
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
