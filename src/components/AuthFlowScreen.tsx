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
import { getClientDevicePayload } from "@/lib/device";
import LogoDrawLoader from "@/components/LogoDrawLoader";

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
    label: "Cleaning Service — Meldiana",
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
    label: "Security — Rizal Effendi",
    nik: "1671122210790005",
    pass: "bbpom123",
    style: "bg-sky-50/80 hover:bg-sky-100/80 border-sky-200/70 text-sky-900",
    subColor: "text-sky-700",
  },
  {
    label: "Security — Rico Rivaldo",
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
  const [loadingStage, setLoadingStage] = useState<"verifying" | "redirecting">(
    "verifying"
  );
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
    setShowHelper(false);
    setMode(nextMode);
    const targetUrl = nextMode === "login" ? "/login" : "/";
    if (window.location.pathname !== targetUrl) {
      window.history.pushState(null, "", targetUrl);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoadingStage("verifying");
    setLoading(true);
    const startedAt = Date.now();

    try {
      const device = await getClientDevicePayload();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, device }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal.");
        setLoading(false);
        return;
      }

      setLoadingStage("redirecting");
      const elapsed = Date.now() - startedAt;
      const minAnimMs = 1550;
      if (elapsed < minAnimMs) {
        await new Promise((resolve) =>
          setTimeout(resolve, minAnimMs - elapsed)
        );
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
    <div className="h-dvh w-full overflow-hidden overscroll-none bg-[#dff2f7] flex items-center justify-center sm:p-4">
      {/* Mobile-first App Frame (Locked inside viewport, zero outer scroll) */}
      <div className="w-full max-w-[430px] h-full sm:h-[min(760px,calc(100dvh-2rem))] bg-[#f3fafc] sm:rounded-[2.5rem] shadow-2xl shadow-[#007c92]/15 overflow-hidden flex flex-col relative border border-white/80">
        {/* Overlay Animasi Loading Logo Saat Login */}
        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-50 bg-[#f3fafc]/88 backdrop-blur-md flex items-center justify-center p-6 animate-admin-up"
          >
            <div className="w-full max-w-[290px] rounded-[2rem] bg-white/85 border border-[#bfeaf2] shadow-xl shadow-[#007c92]/15 px-6 py-8">
              <LogoDrawLoader
                size={118}
                label={
                  loadingStage === "redirecting"
                    ? "Login Berhasil!"
                    : "Memverifikasi Akun..."
                }
                sublabel={
                  loadingStage === "redirecting"
                    ? "Membuka aplikasi absensi..."
                    : "Menyiapkan perangkat & jadwal kerja"
                }
              />
            </div>
          </div>
        )}
                {/* Top Hero Image Section (Smooth percentage height transition, zero text reflow) */}
        <div
          className={`relative bg-slate-900 flex flex-col items-center justify-center px-6 shrink-0 transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isLogin ? "h-[26%]" : "h-[45%]"
          }`}
        >
          <img
            src="/assets/gambar-login.jpg"
            alt="Gedung BBPOM Palembang"
            className={`absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isLogin ? "scale-105" : "scale-100"
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/25 to-black/55" />

          {/* Top Bar Back Button */}
          <div
            className={`absolute top-4 left-4 z-20 transition-all duration-300 ease-out ${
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

          {/* Shared Center Brand (GPU transform scale only — rock solid) */}
          <div
            className={`relative z-10 flex flex-col items-center text-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isLogin ? "scale-[0.86] translate-y-2" : "scale-100 translate-y-8"
            }`}
          >
            <h2 className="text-xl font-extrabold text-white tracking-wider drop-shadow-md uppercase">
              BBPOM PALEMBANG
            </h2>
            <p className="text-xs font-medium text-white/90 mt-1 drop-shadow">
              Absensi Tenaga Alih Daya
            </p>
          </div>
        </div>

        {/* Bottom Curved Sheet */}
        <div className="relative flex-1 min-h-0 bg-[#f3fafc] flex flex-col">
          {/* Smooth Convex Dome Curve */}
          <svg
            viewBox="0 0 430 40"
            preserveAspectRatio="none"
            className="absolute -top-8 left-0 w-full h-9 text-[#f3fafc] fill-current pointer-events-none z-10"
          >
            <path d="M0,40 C120,0 310,0 430,40 L430,40 L0,40 Z" />
          </svg>

          {/* Subtle Cyan-Teal Ambient Mist */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-20 w-72 h-72 rounded-full opacity-55"
            style={{
              background:
                "radial-gradient(circle, rgba(26,187,208,0.22) 0%, rgba(26,187,208,0) 70%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 -left-24 w-64 h-64 rounded-full opacity-50"
            style={{
              background:
                "radial-gradient(circle, rgba(0,143,166,0.16) 0%, rgba(0,143,166,0) 70%)",
            }}
          />

          {/* Sheet Content Area */}
          <div className="relative z-10 flex-1 min-h-0 overflow-hidden px-6 pt-1 pb-5 flex flex-col justify-between">
            {/* PANEL 1: WELCOME CONTENT */}
            <div
              aria-hidden={isLogin}
              className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isLogin
                  ? "opacity-0 -translate-y-4 pointer-events-none max-h-0 overflow-hidden"
                  : "opacity-100 translate-y-0 flex-1 flex flex-col justify-center text-center"
              }`}
            >
              <div>
                <div className="w-[90px] h-[90px] p-2 mx-auto mb-3 overflow-hidden flex items-center justify-center">
                  <img
                    src="/assets/logo-bpom.png"
                    alt="Logo Badan POM"
                    className="w-full h-full object-contain"
                  />
                </div>
                <h1 className="text-3xl font-extrabold tracking-tight text-[#0f2a33]">
                  WELCOME
                </h1>
                <p className="text-sm text-[#567079] mt-2 leading-relaxed max-w-[290px] mx-auto">
                  Catat kehadiran lebih mudah dan akurat
                  <br />
                  <span className="font-semibold text-[#007c92]">
                    PT Dapensi Trio Usaha
                  </span>{" "}
                  &bull; BBPOM Palembang
                </p>

                <div className="mt-5 space-y-2.5 max-w-[280px] mx-auto">
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#006b7f] via-[#009cb3] to-[#1abbd0] hover:from-[#005868] hover:to-[#008fa6] active:scale-[0.98] text-white font-semibold text-sm shadow-lg shadow-[#007c92]/25 transition"
                  >
                    Login
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGuide(true)}
                    className="w-full py-3.5 px-6 rounded-full bg-white/85 hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] font-semibold text-sm border border-[#bfeaf2] shadow-xs transition flex items-center justify-center gap-1.5"
                  >
                    <HelpCircle className="w-4 h-4 text-[#008fa6]" />
                    Panduan Akun
                  </button>
                </div>
              </div>
            </div>

            {/* PANEL 2: LOGIN FORM CONTENT */}
            <div
              aria-hidden={!isLogin}
              className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isLogin
                  ? "opacity-100 translate-y-0 flex-1 min-h-0 overflow-y-auto pr-0.5 delay-75"
                  : "opacity-0 translate-y-6 pointer-events-none max-h-0 overflow-hidden"
              }`}
            >
              <div className="text-center mb-4">
                <h1 className="text-xl font-extrabold text-[#0f2a33]">
                  Masuk ke Akun
                </h1>
                <p className="text-xs text-[#567079] mt-1">
                  Masukkan NIK (16 digit) atau Email yang terdaftar
                </p>
              </div>

              {error && (
                <div className="mb-3 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0f2a33] mb-1.5 ml-1">
                    NIK atau Email
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-[#008fa6] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Contoh: 1671086707970003"
                      required
                      autoComplete="username"
                      tabIndex={isLogin ? 0 : -1}
                      className="w-full pl-11 pr-4 py-3 rounded-2xl border border-[#bfeaf2]/80 bg-white/80 text-sm text-[#0f2a33] placeholder:text-[#567079]/60 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20 focus:border-[#008fa6] focus:bg-white transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0f2a33] mb-1.5 ml-1">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#008fa6] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      required
                      autoComplete="current-password"
                      tabIndex={isLogin ? 0 : -1}
                      className="w-full pl-11 pr-12 py-3 rounded-2xl border border-[#bfeaf2]/80 bg-white/80 text-sm text-[#0f2a33] placeholder:text-[#567079]/60 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/20 focus:border-[#008fa6] focus:bg-white transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      tabIndex={isLogin ? 0 : -1}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#567079]/70 hover:text-[#007c92] p-1.5"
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
                  className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#006b7f] via-[#009cb3] to-[#1abbd0] hover:from-[#005868] hover:to-[#008fa6] active:scale-[0.98] text-white font-semibold text-sm shadow-lg shadow-[#007c92]/25 flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  {loading ? "Memverifikasi..." : "Masuk Sekarang"}
                </button>
              </form>

              {/* Info Akun Uji Coba (Collapsible) */}
              <div className="mt-4 pt-3 border-t border-[#bfeaf2]/60">
                <button
                  type="button"
                  onClick={() => setShowHelper((prev) => !prev)}
                  tabIndex={isLogin ? 0 : -1}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/75 hover:bg-[#e6f7fa]/80 border border-[#bfeaf2]/50 text-xs font-semibold text-[#0f2a33] transition"
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#008fa6]" />
                    Akun Awal (Testing)
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#567079]">
                    {showHelper ? "Tutup" : "Pilih Akun"}
                    {showHelper ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                {showHelper && (
                  <div className="mt-2 space-y-2 text-xs max-h-44 overflow-y-auto pr-0.5">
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
                          NIK: <span className="font-mono">{acc.nik}</span> &bull;
                          Pass: <span className="font-mono">{acc.pass}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <p className="text-center text-[11px] text-[#567079]/75 pt-3 shrink-0">
              &copy; {new Date().getFullYear()} PT Dapensi Trio Usaha
            </p>
          </div>
        </div>
      </div>

      {/* Modal Panduan Singkat */}
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#f3fafc]/95 backdrop-blur-md border border-white rounded-3xl max-w-[380px] w-full p-6 space-y-4 shadow-2xl shadow-[#007c92]/20">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0f2a33]">
                Panduan Masuk Aplikasi
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2]/60"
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
                <strong>2. Izin Kamera &amp; GPS:</strong> Saat melakukan absen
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
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#006b7f] via-[#009cb3] to-[#1abbd0] hover:from-[#005868] hover:to-[#008fa6] text-white text-center text-xs font-bold shadow-md shadow-[#007c92]/20 transition"
            >
              Lanjut ke Halaman Login
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
