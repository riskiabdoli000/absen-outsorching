"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  ImagePlus,
  Info,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Upload,
} from "lucide-react";

interface BrandingState {
  authBannerUrl: string;
  customBannerUrl: string | null;
  defaultBannerUrl: string;
  isCustom: boolean;
  updatedAt: string | null;
}

export default function AdminTampilanPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [branding, setBranding] = useState<BrandingState | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<{
    width: number;
    height: number;
    sizeKb: number;
  } | null>(null);
  const [previewMode, setPreviewMode] = useState<"welcome" | "login">("welcome");

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const loadBranding = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/branding", { cache: "no-store" });
      const json = await res.json();
      if (json.branding) setBranding(json.branding);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBranding();
  }, [loadBranding]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function clearDraftFile() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setSelectedFile(null);
    setPreviewMeta(null);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setFeedback(null);

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      clearDraftFile();
      setFeedback({
        ok: false,
        text: "Format gambar harus JPG, PNG, atau WebP.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      clearDraftFile();
      setFeedback({
        ok: false,
        text: "Ukuran gambar maksimal 5 MB.",
      });
      return;
    }

    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(objUrl);
      setSelectedFile(file);
      setPreviewMeta({
        width: img.naturalWidth,
        height: img.naturalHeight,
        sizeKb: Math.round(file.size / 1024),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      clearDraftFile();
      setFeedback({
        ok: false,
        text: "File gambar tidak dapat dibaca.",
      });
    };
    img.src = objUrl;
  }

  async function handleUpload() {
    if (!selectedFile) return;
    setSaving(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("banner", selectedFile);

      const res = await fetch("/api/admin/branding", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: json.error || "Gagal menyimpan gambar baru.",
        });
        return;
      }

      if (json.branding) setBranding(json.branding);
      clearDraftFile();
      setFeedback({
        ok: true,
        text:
          json.message ||
          "Gambar gedung halaman Welcome & Login berhasil diperbarui.",
      });
    } catch {
      setFeedback({
        ok: false,
        text: "Koneksi gagal saat mengunggah gambar.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDefault() {
    setResetting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/branding", {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: json.error || "Gagal mengembalikan gambar default.",
        });
        return;
      }

      if (json.branding) setBranding(json.branding);
      clearDraftFile();
      setFeedback({
        ok: true,
        text:
          json.message || "Gambar gedung berhasil dikembalikan ke default.",
      });
    } catch {
      setFeedback({
        ok: false,
        text: "Koneksi gagal saat mereset gambar.",
      });
    } finally {
      setResetting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-3xl bg-[#007c92]/20" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 rounded-3xl bg-white border border-[#d4ecf2]" />
          <div className="lg:col-span-5 h-96 rounded-3xl bg-white border border-[#d4ecf2]" />
        </div>
      </div>
    );
  }

  const activeBannerSrc =
    previewUrl || branding?.authBannerUrl || "/assets/gambar-login.jpg";
  const busy = saving || resetting;

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <section className="animate-admin-up rounded-3xl bg-[#007c92] border border-[#00687a] text-white p-6 lg:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <ImageIcon className="w-3.5 h-3.5" />
              Kustomisasi Tampilan Autentikasi
            </span>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
              Gambar Halaman Welcome &amp; Login
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Ubah foto gedung / latar atas yang tampil pada halaman Welcome (
              <code className="font-mono bg-white/15 px-1.5 py-0.5 rounded">
                /
              </code>
              ) dan Login (
              <code className="font-mono bg-white/15 px-1.5 py-0.5 rounded">
                /login
              </code>
              ). Gambar lama otomatis terhapus saat Anda mengunggah gambar baru.
            </p>
          </div>

          <button
            type="button"
            onClick={loadBranding}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#00687a] hover:bg-[#005868] border border-white/25 text-white text-xs font-bold transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Muat Ulang
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel Unggah & Pengaturan Gambar */}
        <section
          style={{ animationDelay: "80ms" }}
          className="animate-admin-up lg:col-span-7 bg-white border border-[#d4ecf2] rounded-3xl p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Foto Gedung / Banner Atas
              </h2>
              <p className="text-xs text-[#567079] mt-0.5">
                Digunakan sebagai latar hero pada halaman Welcome &amp; Login
              </p>
            </div>
            <span
              className={`text-[11px] font-extrabold px-3 py-1 rounded-full border ${
                branding?.isCustom
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-[#eef8fb] text-[#006b7f] border-[#bfeaf2]"
              }`}
            >
              {branding?.isCustom ? "Gambar Custom Aktif" : "Gambar Default"}
            </span>
          </div>

          {/* Informasi Rekomendasi */}
          <div className="rounded-2xl bg-[#f4fafc] border border-[#d4ecf2] p-4 space-y-2 text-xs text-[#567079]">
            <p className="font-extrabold text-[#006b7f] flex items-center gap-1.5">
              <Info className="w-4 h-4 shrink-0" />
              Ketentuan &amp; Rekomendasi Gambar
            </p>
            <ul className="list-disc pl-5 space-y-1 leading-relaxed">
              <li>
                Format yang didukung:{" "}
                <strong className="text-[#0f2a33]">JPG, PNG, atau WebP</strong>{" "}
                dengan ukuran maksimal{" "}
                <strong className="text-[#0f2a33]">5 MB</strong>.
              </li>
              <li>
                Disarankan rasio mendatar (landscape, mis.{" "}
                <strong className="text-[#0f2a33]">16:9 / 1200&times;800 px</strong>
                ) agar foto gedung terlihat proporsional di atas judul{" "}
                <strong className="text-[#0f2a33]">KITO HADIR</strong>.
              </li>
              <li>
                Gambar sebelumnya otomatis dihapus dari server saat diganti
                atau dikembalikan ke default.
              </li>
            </ul>
          </div>

          {/* Thumbnail Saat Ini / Draft Terpilih */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#0f2a33]">
                {previewUrl ? "Pratinjau File Dipilih" : "Gambar Aktif Saat Ini"}
              </span>
              {previewMeta && (
                <span className="font-mono text-[11px] font-semibold text-[#007c92]">
                  {previewMeta.width}&times;{previewMeta.height} px &bull;{" "}
                  {previewMeta.sizeKb} KB
                </span>
              )}
            </div>

            <div className="relative h-56 w-full rounded-2xl overflow-hidden border border-[#d4ecf2] bg-slate-100">
              <img
                src={activeBannerSrc}
                alt="Preview Gambar Gedung"
                className="w-full h-full object-cover object-center"
              />
              {previewUrl && (
                <span className="absolute top-3 left-3 text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-amber-500 text-white shadow-xs">
                  Belum Disimpan
                </span>
              )}
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-2xl p-3.5 text-xs font-semibold border flex items-start gap-2 ${
                feedback.ok
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Tombol Aksi */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#f4fafc] hover:bg-[#e6f7fa] border border-[#bfeaf2] text-[#006b7f] text-xs font-extrabold transition disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4" />
              {selectedFile ? "Pilih Gambar Lain" : "Pilih Gambar Gedung"}
            </button>

            <button
              type="button"
              disabled={busy || !selectedFile}
              onClick={handleUpload}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-45"
            >
              <Upload className="w-4 h-4" />
              {saving ? "Mengunggah..." : "Simpan Gambar Baru"}
            </button>

            {previewUrl && (
              <button
                type="button"
                disabled={busy}
                onClick={clearDraftFile}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 text-xs font-bold transition disabled:opacity-50"
              >
                Batal Pilih
              </button>
            )}

            {branding?.isCustom && (
              <button
                type="button"
                disabled={busy}
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition disabled:opacity-50 ml-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {resetting ? "Mereset..." : "Kembalikan ke Default"}
              </button>
            )}
          </div>
        </section>

        {/* Panel Live Preview Frame Mobile */}
        <section
          style={{ animationDelay: "140ms" }}
          className="animate-admin-up lg:col-span-5 bg-white border border-[#d4ecf2] rounded-3xl p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#0f2a33]">
                  Pratinjau Tampilan HP
                </h2>
                <p className="text-[11px] text-[#567079]">
                  Simulasi di layar Welcome &amp; Login
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-full bg-[#f4fafc] border border-[#d4ecf2] p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setPreviewMode("welcome")}
                className={`px-3 py-1 rounded-full transition ${
                  previewMode === "welcome"
                    ? "bg-[#007c92] text-white"
                    : "text-[#567079] hover:text-[#0f2a33]"
                }`}
              >
                Welcome
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("login")}
                className={`px-3 py-1 rounded-full transition ${
                  previewMode === "login"
                    ? "bg-[#007c92] text-white"
                    : "text-[#567079] hover:text-[#0f2a33]"
                }`}
              >
                Login
              </button>
            </div>
          </div>

          {/* Mini Phone Mockup */}
          <div className="mx-auto w-full max-w-[280px] h-[470px] rounded-[2rem] border-4 border-[#0f2a33] bg-[#f3fafc] overflow-hidden shadow-md flex flex-col">
            <div
              className={`relative bg-slate-900 flex flex-col items-center justify-center px-4 transition-all duration-300 ${
                previewMode === "login" ? "h-[30%]" : "h-[46%]"
              }`}
            >
              <img
                src={activeBannerSrc}
                alt="Pratinjau Gedung"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-black/35" />
              <div className="relative z-10 text-center translate-y-2">
                <p className="text-sm font-extrabold text-white tracking-wider uppercase drop-shadow">
                  KITO HADIR
                </p>
                <p className="text-[10px] text-white/90 mt-0.5 drop-shadow">
                  Absensi Tenaga Alih Daya &bull; BBPOM Palembang
                </p>
              </div>
            </div>

            <div className="relative flex-1 bg-[#f3fafc] px-5 pt-4 pb-5 flex flex-col justify-between">
              <svg
                viewBox="0 0 430 40"
                preserveAspectRatio="none"
                className="absolute -top-6 left-0 w-full h-7 text-[#f3fafc] fill-current pointer-events-none"
              >
                <path d="M0,40 C120,0 310,0 430,40 L430,40 L0,40 Z" />
              </svg>

              {previewMode === "welcome" ? (
                <div className="my-auto text-center space-y-2.5">
                  <div className="w-14 h-14 mx-auto">
                    <img
                      src="/assets/logo-bpom.png"
                      alt="Logo BPOM"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <p className="text-xl font-extrabold text-[#0f2a33]">WELCOME</p>
                  <p className="text-[10px] text-[#567079] leading-relaxed">
                    Catat kehadiran lebih mudah dan akurat
                    <br />
                    <span className="font-bold text-[#007c92]">
                      Balai Besar POM di Palembang
                    </span>
                  </p>
                  <div className="pt-2 space-y-1.5">
                    <div className="py-2 rounded-full bg-[#007c92] text-white text-[11px] font-bold">
                      Login
                    </div>
                    <div className="py-2 rounded-full bg-white border border-[#bfeaf2] text-[#006b7f] text-[11px] font-bold">
                      Panduan Akun
                    </div>
                  </div>
                </div>
              ) : (
                <div className="my-auto space-y-2.5">
                  <div className="text-center space-y-1">
                    <div className="w-14 h-14 mx-auto">
                      <img
                        src="/assets/logo-bpom.png"
                        alt="Logo BPOM"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="text-base font-extrabold text-[#0f2a33]">
                      Masuk Akun
                    </p>
                    <p className="text-[10px] text-[#567079]">
                      Gunakan NIK atau email terdaftar
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="h-9 rounded-full bg-white border border-[#d4ecf2] px-3.5 flex items-center text-[10px] text-slate-400">
                      NIK / Email
                    </div>
                    <div className="h-9 rounded-full bg-white border border-[#d4ecf2] px-3.5 flex items-center text-[10px] text-slate-400">
                      Kata Sandi
                    </div>
                    <div className="h-9 rounded-full bg-[#007c92] text-white text-[11px] font-bold flex items-center justify-center">
                      Masuk Sekarang
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[9px] text-center text-[#567079]/75">
                &copy; 2026 Balai Besar POM di Palembang
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
