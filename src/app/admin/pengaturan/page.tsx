"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";

interface AdminProfile {
  id: number;
  nik: string;
  name: string;
  gender: "LAKI_LAKI" | "PEREMPUAN" | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function AdminPengaturanPage() {
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Form Data Diri
  const [form, setForm] = useState({
    name: "",
    nik: "",
    gender: "LAKI_LAKI",
    email: "",
    phone: "",
    companyName: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Form Ubah Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/profile", { cache: "no-store" });
      const json = await res.json();
      if (json.user) {
        setProfile(json.user);
        setForm({
          name: json.user.name || "",
          nik: json.user.nik || "",
          gender: json.user.gender || "LAKI_LAKI",
          email: json.user.email || "",
          phone: json.user.phone || "",
          companyName: json.user.companyName || "BBPOM di Palembang",
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileMsg({
          ok: false,
          text: json.error || "Gagal memperbarui data diri.",
        });
      } else {
        setProfile(json.user);
        setProfileMsg({
          ok: true,
          text: json.message || "Data diri berhasil disimpan.",
        });
      }
    } catch {
      setProfileMsg({
        ok: false,
        text: "Terjadi kesalahan jaringan. Silakan coba lagi.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);

    if (newPassword.length < 6) {
      setPwMsg({
        ok: false,
        text: "Kata sandi baru minimal harus 6 karakter.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwMsg({
        ok: false,
        text: "Konfirmasi kata sandi baru tidak cocok.",
      });
      return;
    }

    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwMsg({
          ok: false,
          text: json.error || "Gagal memperbarui kata sandi.",
        });
      } else {
        setPwMsg({
          ok: true,
          text: json.message || "Kata sandi berhasil diperbarui.",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPwMsg({
        ok: false,
        text: "Terjadi kesalahan jaringan. Silakan coba lagi.",
      });
    } finally {
      setSavingPw(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-40 rounded-[1.75rem] bg-[#007c92]/20" />
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 rounded-3xl bg-white" />
          <div className="lg:col-span-5 h-96 rounded-3xl bg-white" />
        </div>
      </div>
    );
  }

  const isEksekutif = profile?.role === "EKSEKUTIF";

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Banner (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <Settings className="w-3.5 h-3.5" />
              {isEksekutif
                ? "Akun & Keamanan Eksekutif"
                : "Akun & Keamanan Administrator"}
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              {isEksekutif
                ? "Pengaturan Akun Eksekutif"
                : "Pengaturan Akun Admin"}
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              {isEksekutif
                ? "Perbarui informasi data diri eksekutif, kontak resmi, serta ganti kata sandi secara berkala untuk menjaga keamanan akun Anda."
                : "Perbarui informasi data diri administrator, kontak resmi, serta ganti kata sandi secara berkala untuk menjaga keamanan panel monitoring."}
            </p>
          </div>

          {/* Account Summary Tile */}
          <div className="shrink-0 bg-[#00687a] border border-white/20 rounded-3xl p-4 sm:p-5 min-w-[260px] flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white text-[#007c92] flex items-center justify-center font-extrabold text-lg shrink-0">
              {(profile?.name || (isEksekutif ? "E" : "A"))
                .slice(0, 1)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-white truncate">
                {profile?.name ||
                  (isEksekutif ? "Eksekutif" : "Administrator")}
              </p>
              <p className="text-[11px] font-mono text-cyan-100 truncate">
                ID: {profile?.nik || "-"}
              </p>
              <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-100">
                <ShieldCheck className="w-3 h-3" />
                Status: {profile?.isActive ? "Aktif" : "Nonaktif"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Content */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Form Data Diri */}
        <section
          style={{ animationDelay: "80ms" }}
          className="animate-admin-up lg:col-span-7 bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-6 flex flex-col justify-between"
        >
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-[#e4f2f6]">
              <div className="w-10 h-10 rounded-xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0f2a33]">
                  {isEksekutif
                    ? "Data Diri Eksekutif"
                    : "Data Diri Administrator"}
                </h2>
                <p className="text-xs text-[#567079]">
                  {isEksekutif
                    ? "Informasi akun yang digunakan untuk masuk dan memantau panel eksekutif"
                    : "Informasi akun yang digunakan untuk masuk dan mengelola panel admin"}
                </p>
              </div>
            </div>

            {profileMsg && (
              <div
                className={`rounded-2xl p-3.5 text-xs font-bold border flex items-center gap-2 ${
                  profileMsg.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-rose-50 border-rose-200 text-rose-700"
                }`}
              >
                {profileMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                )}
                {profileMsg.text}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#008fa6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    placeholder="Nama lengkap administrator"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  NIK / Username Login
                </label>
                <input
                  type="text"
                  value={form.nik}
                  onChange={(e) => setForm({ ...form, nik: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  Jenis Kelamin
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                >
                  <option value="LAKI_LAKI">Laki - Laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  Email Resmi
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#008fa6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="admin@instansi.go.id"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  No. HP / WhatsApp
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#008fa6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="08xxxxxxxxxx"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  Instansi / Perusahaan
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-[#008fa6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.companyName}
                    onChange={(e) =>
                      setForm({ ...form, companyName: e.target.value })
                    }
                    placeholder="Contoh: PT Dapensi Trio Usaha / BBPOM Palembang"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#007c92] hover:bg-[#00687a] active:scale-[0.98] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? "Menyimpan..." : "Simpan Data Diri"}
              </button>
            </div>
          </form>
        </section>

        {/* Right Column: Form Ubah Kata Sandi */}
        <section
          style={{ animationDelay: "140ms" }}
          className="animate-admin-up lg:col-span-5 bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-6 flex flex-col justify-between gap-5"
        >
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-[#e4f2f6]">
              <div className="w-10 h-10 rounded-xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0f2a33]">
                  Ubah Kata Sandi
                </h2>
                <p className="text-xs text-[#567079]">
                  Gunakan kombinasi minimal 6 karakter yang sulit ditebak
                </p>
              </div>
            </div>

            {pwMsg && (
              <div
                className={`rounded-2xl p-3.5 text-xs font-bold border flex items-center gap-2 ${
                  pwMsg.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-rose-50 border-rose-200 text-rose-700"
                }`}
              >
                {pwMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                )}
                {pwMsg.text}
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  Kata Sandi Saat Ini
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    placeholder="Masukkan kata sandi lama"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((p) => !p)}
                    aria-label="Lihat kata sandi saat ini"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#567079] hover:text-[#007c92] p-1"
                  >
                    {showCurrentPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  Kata Sandi Baru
                </label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((p) => !p)}
                    aria-label="Lihat kata sandi baru"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#567079] hover:text-[#007c92] p-1"
                  >
                    {showNewPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1.5">
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPw ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl border border-[#bfeaf2] bg-[#f8fcfd] text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((p) => !p)}
                    aria-label="Lihat konfirmasi kata sandi"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#567079] hover:text-[#007c92] p-1"
                  >
                    {showConfirmPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPw}
              className="w-full py-3 rounded-full bg-[#0b2830] hover:bg-[#123c47] active:scale-[0.98] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
            >
              {savingPw ? "Memproses..." : "Perbarui Kata Sandi"}
            </button>
          </form>

          <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 flex items-start gap-3 text-xs text-[#567079]">
            <ShieldCheck className="w-4 h-4 text-[#007c92] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Perubahan NIK/Email login akan langsung berlaku pada sesi aktif
              Anda. Pastikan untuk menyimpan kata sandi baru di tempat yang aman.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}