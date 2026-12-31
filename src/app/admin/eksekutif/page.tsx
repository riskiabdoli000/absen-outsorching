"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";

interface ExecutiveRow {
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

export default function AdminEksekutifPage() {
  const [rows, setRows] = useState<ExecutiveRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal Tambah/Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExecutiveRow | null>(null);
  const [showFormPw, setShowFormPw] = useState(false);
  const [form, setForm] = useState({
    nik: "",
    name: "",
    gender: "LAKI_LAKI",
    email: "",
    phone: "",
    companyName: "BBPOM di Palembang",
    password: "",
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal Reset Password
  const [resetTarget, setResetTarget] = useState<ExecutiveRow | null>(null);
  const [resetPwValue, setResetPwValue] = useState("bbpom123");
  const [showResetPw, setShowResetPw] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Modal Hapus
  const [deleteTarget, setDeleteTarget] = useState<ExecutiveRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = new URLSearchParams({
          search,
          status: statusFilter,
        });
        const res = await fetch(`/api/admin/executives?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.executives) setRows(json.executives);
        if (json.summary) setSummary(json.summary);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, statusFilter]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setErrorMsg(null);
    setShowFormPw(false);
    setForm({
      nik: "",
      name: "",
      gender: "LAKI_LAKI",
      email: "",
      phone: "",
      companyName: "BBPOM di Palembang",
      password: "",
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEdit(row: ExecutiveRow) {
    setEditing(row);
    setErrorMsg(null);
    setShowFormPw(false);
    setForm({
      nik: row.nik,
      name: row.name,
      gender: row.gender || "LAKI_LAKI",
      email: row.email || "",
      phone: row.phone || "",
      companyName: row.companyName || "BBPOM di Palembang",
      password: "",
      isActive: row.isActive,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = editing
        ? {
            nik: form.nik,
            name: form.name,
            gender: form.gender,
            email: form.email,
            phone: form.phone,
            companyName: form.companyName,
            isActive: form.isActive,
            ...(form.password ? { resetPassword: form.password } : {}),
          }
        : {
            nik: form.nik,
            name: form.name,
            gender: form.gender,
            email: form.email,
            phone: form.phone,
            companyName: form.companyName,
            password: form.password || "bbpom123",
            isActive: form.isActive,
          };

      const res = await fetch(
        editing
          ? `/api/admin/executives/${editing.id}`
          : "/api/admin/executives",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Gagal menyimpan akun eksekutif.");
        return;
      }

      setModalOpen(false);
      loadData(true);
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  function openResetModal(row: ExecutiveRow) {
    setResetTarget(row);
    setResetPwValue("bbpom123");
    setShowResetPw(false);
    setResetSuccess(false);
    setResetError(null);
  }

  async function confirmResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setResetError(null);
    try {
      const res = await fetch(`/api/admin/executives/${resetTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetPassword: resetPwValue }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResetError(json.error || "Gagal mereset kata sandi.");
        return;
      }
      setResetSuccess(true);
      setTimeout(() => {
        setResetTarget(null);
        setResetSuccess(false);
      }, 1400);
    } catch {
      setResetError("Tidak dapat terhubung ke server.");
    } finally {
      setResetting(false);
    }
  }

  async function handleToggleActive(row: ExecutiveRow) {
    const res = await fetch(`/api/admin/executives/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !row.isActive }),
    });
    if (res.ok) {
      loadData(true);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/admin/executives/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(json.error || "Gagal menghapus akun eksekutif.");
        return;
      }
      setDeleteTarget(null);
      loadData(true);
    } catch {
      setDeleteError("Terjadi kesalahan koneksi saat menghapus.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Banner (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <UserCheck className="w-3.5 h-3.5" />
              Data Master &bull; Akses Pimpinan &amp; Pengawas
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Akun Eksekutif
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Kelola akun dengan role <strong>EKSEKUTIF</strong> untuk memantau
              Dashboard, Monitoring Absensi (Excel/PDF), Logbook Harian, dan
              meninjau Approval Izin tanpa akses mengubah pengaturan sistem.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                Tambah Eksekutif
              </button>
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#0b2830]/35 hover:bg-[#0b2830]/50 border border-white/20 text-white text-xs font-semibold transition disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Memuat..." : "Segarkan"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[92px]">
              <p className="text-[11px] text-cyan-100 font-semibold">Total</p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.total}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[92px]">
              <p className="text-[11px] text-cyan-100 font-semibold">Aktif</p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.active}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[92px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Nonaktif
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {summary.inactive}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section
        style={{ animationDelay: "60ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 grid sm:grid-cols-12 gap-3.5 items-end"
      >
        <div className="sm:col-span-8">
          <label className="text-[11px] font-bold text-[#0f2a33] block mb-1.5">
            Cari Nama / NIP / Email / Unit Kerja
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#008fa6] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama, NIP/username, email, atau instansi..."
              className="w-full rounded-full border border-[#bfeaf2] bg-white/90 pl-10 pr-4 py-2 text-xs text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
            />
          </div>
        </div>

        <div className="sm:col-span-4">
          <label className="text-[11px] font-bold text-[#0f2a33] block mb-1.5">
            Status Akun
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-full border border-[#bfeaf2] bg-white/90 px-4 py-2 text-xs font-semibold text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </section>

      {/* Tabel Akun Eksekutif */}
      <section
        style={{ animationDelay: "120ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Daftar Akun Eksekutif
            </h2>
            <p className="text-xs text-[#567079]">
              Login melalui halaman{" "}
              <span className="font-mono font-bold text-[#007c92]">/login</span>{" "}
              menggunakan NIP/Username atau Email
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
            {rows.length} Akun Ditampilkan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3.5 font-bold">Eksekutif</th>
                <th className="text-left px-4 py-3.5 font-bold">
                  NIP / Username Login
                </th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Unit Kerja / Instansi
                </th>
                <th className="text-left px-4 py-3.5 font-bold">Kontak</th>
                <th className="text-center px-4 py-3.5 font-bold">Status</th>
                <th className="text-center px-5 py-3.5 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-[#567079]">
                    Memuat data akun eksekutif...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-[#567079]">
                    <div className="space-y-2 max-w-md mx-auto">
                      <p className="font-bold text-[#0f2a33]">
                        Belum ada akun Eksekutif yang sesuai filter.
                      </p>
                      <p className="text-[11px] text-[#567079]">
                        Klik tombol <strong>+ Tambah Eksekutif</strong> untuk
                        membuat akun pemantauan baru bagi pimpinan atau pengawas.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-[#f4fafc] transition-colors align-middle"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#007c92] text-white flex items-center justify-center font-extrabold text-xs shrink-0">
                          {r.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0f2a33]">
                            {r.name}
                          </p>
                          <p className="text-[10px] font-semibold text-[#007c92]">
                            {r.gender === "PEREMPUAN"
                              ? "Perempuan"
                              : r.gender === "LAKI_LAKI"
                                ? "Laki-laki"
                                : "Role: EKSEKUTIF"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] font-mono font-bold text-[11px]">
                        {r.nik}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="inline-flex items-center gap-1.5 font-semibold text-[#0f2a33]">
                        <Building2 className="w-3.5 h-3.5 text-[#008fa6] shrink-0" />
                        {r.companyName || "BBPOM di Palembang"}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 space-y-0.5 text-[11px] text-[#567079]">
                      <p className="flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-[#008fa6] shrink-0" />
                        <span>{r.email || "-"}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-[#008fa6] shrink-0" />
                        <span>{r.phone || "-"}</span>
                      </p>
                    </td>

                    <td className="px-4 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(r)}
                        title="Klik untuk aktifkan / nonaktifkan akun"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition ${
                          r.isActive
                            ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
                        }`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        {r.isActive ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          title="Edit akun"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] font-bold transition"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openResetModal(r)}
                          title="Reset kata sandi"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Sandi
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(r);
                          }}
                          title="Hapus akun"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit Eksekutif */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0f2a33]">
                  {editing ? "Edit Akun Eksekutif" : "Tambah Akun Eksekutif"}
                </h2>
                <p className="text-xs text-[#567079]">
                  Akun ini memiliki akses pemantauan &amp; approval izin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {errorMsg}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="font-bold text-[#0f2a33] block mb-1">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Kepala Bagian Tata Usaha"
                  className="w-full rounded-2xl border border-[#bfeaf2] px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                />
              </div>

              <div>
                <label className="font-bold text-[#0f2a33] block mb-1">
                  NIP / Username Login <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.nik}
                  onChange={(e) => setForm({ ...form, nik: e.target.value })}
                  placeholder="Contoh: eksekutif.bbpom"
                  className="w-full rounded-2xl border border-[#bfeaf2] px-3.5 py-2.5 font-mono text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                />
              </div>

              <div>
                <label className="font-bold text-[#0f2a33] block mb-1">
                  Jenis Kelamin
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                >
                  <option value="LAKI_LAKI">Laki-laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-[#0f2a33] block mb-1">
                  Email (Opsional, bisa untuk login)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="nama@pom.go.id"
                  className="w-full rounded-2xl border border-[#bfeaf2] px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                />
              </div>

              <div>
                <label className="font-bold text-[#0f2a33] block mb-1">
                  No. HP / WhatsApp
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-2xl border border-[#bfeaf2] px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-bold text-[#0f2a33] block mb-1">
                  Unit Kerja / Instansi
                </label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) =>
                    setForm({ ...form, companyName: e.target.value })
                  }
                  placeholder="BBPOM di Palembang"
                  className="w-full rounded-2xl border border-[#bfeaf2] px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-bold text-[#0f2a33] block mb-1">
                  {editing
                    ? "Kata Sandi Baru (Kosongkan jika tidak ingin mengubah)"
                    : "Kata Sandi Awal (Default: bbpom123 jika dikosongkan)"}
                </label>
                <div className="relative">
                  <input
                    type={showFormPw ? "text" : "password"}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder={
                      editing
                        ? "Minimal 6 karakter jika ingin ganti"
                        : "Minimal 6 karakter (atau kosongkan = bbpom123)"
                    }
                    className="w-full rounded-2xl border border-[#bfeaf2] pl-3.5 pr-10 py-2.5 text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFormPw((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#567079] hover:text-[#007c92]"
                  >
                    {showFormPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2 flex items-center justify-between rounded-2xl bg-[#f4fafc] border border-[#dceff4] px-3.5 py-2.5">
                <div>
                  <p className="font-bold text-[#0f2a33]">Status Akun Aktif</p>
                  <p className="text-[11px] text-[#567079]">
                    Nonaktifkan sementara jika akun tidak boleh login
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#007c92]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-full border border-[#bfeaf2] text-xs font-bold text-[#567079] hover:bg-[#f4fafc]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
              >
                {saving
                  ? "Menyimpan..."
                  : editing
                    ? "Simpan Perubahan"
                    : "Buat Akun Eksekutif"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Reset Kata Sandi */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <form
            onSubmit={confirmResetPassword}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#0f2a33]">
                Reset Kata Sandi Eksekutif
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-full text-[#567079] hover:bg-[#e6f7fa]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#567079]">
              Atur kata sandi baru untuk akun{" "}
              <strong className="text-[#0f2a33]">{resetTarget.name}</strong> (
              <span className="font-mono">{resetTarget.nik}</span>).
            </p>

            {resetSuccess ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-700 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Kata sandi berhasil diperbarui!
              </div>
            ) : (
              <>
                {resetError && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700">
                    {resetError}
                  </div>
                )}
                <div className="relative text-xs">
                  <input
                    type={showResetPw ? "text" : "password"}
                    required
                    minLength={6}
                    value={resetPwValue}
                    onChange={(e) => setResetPwValue(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-2xl border border-[#bfeaf2] pl-3.5 pr-10 py-2.5 text-[#0f2a33] focus:outline-none focus:border-[#007c92]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPw((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#567079] hover:text-[#007c92]"
                  >
                    {showResetPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 rounded-full border border-[#bfeaf2] text-xs font-bold text-[#567079]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={resetting}
                    className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold transition disabled:opacity-60"
                  >
                    {resetting ? "Menyimpan..." : "Simpan Sandi"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <div className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#0f2a33]">
              Hapus Akun Eksekutif?
            </h3>
            <p className="text-xs text-[#567079] leading-relaxed">
              Anda yakin ingin menghapus akun{" "}
              <strong className="text-[#0f2a33]">{deleteTarget.name}</strong> (
              <span className="font-mono">{deleteTarget.nik}</span>)? Akun ini
              tidak akan bisa lagi login ke panel monitoring.
            </p>
            {deleteError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700">
                {deleteError}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-full border border-[#bfeaf2] text-xs font-bold text-[#567079]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
