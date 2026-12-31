"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Edit2,
  KeyRound,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getAvatarImage } from "@/lib/avatar";

interface EmployeeRow {
  id: number;
  nik: string;
  name: string;
  gender: "LAKI_LAKI" | "PEREMPUAN" | null;
  avatarUrl?: string | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  hasBoundDevice?: boolean;
  boundDeviceName?: string | null;
  deviceBoundAt?: string | null;
  pwaInstalledAt?: string | null;
  pwaPlatform?: string | null;
  isActive: boolean;
  positionId: number | null;
  siteId: number | null;
  shiftId: number | null;
  position: { id: number; name: string } | null;
  site: { id: number; name: string } | null;
  shift: { id: number; name: string } | null;
}

interface SelectOption {
  id: number;
  name: string;
}

export default function AdminKaryawanPage() {
  const [users, setUsers] = useState<EmployeeRow[]>([]);
  const [positions, setPositions] = useState<SelectOption[]>([]);
  const [sites, setSites] = useState<SelectOption[]>([]);
  const [shifts, setShifts] = useState<SelectOption[]>([]);
  const [viewerRole, setViewerRole] = useState<"ADMIN" | "EKSEKUTIF" | null>(
    null
  );
  const isEksekutif = viewerRole === "EKSEKUTIF";
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [positionFilter, setPositionFilter] = useState("all");
  const [siteFilter, setSiteFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeRow | null>(null);
  const [form, setForm] = useState({
    nik: "",
    name: "",
    gender: "LAKI_LAKI",
    email: "",
    phone: "",
    companyName: "Dapensi Trio Usaha",
    positionId: "",
    siteId: "",
    shiftId: "",
    password: "",
    isActive: true,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset password confirmation modal state
  const [resetTarget, setResetTarget] = useState<EmployeeRow | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<EmployeeRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Reset device confirmation modal state
  const [resetDeviceTarget, setResetDeviceTarget] =
    useState<EmployeeRow | null>(null);
  const [resettingDevice, setResettingDevice] = useState(false);
  const [resetDeviceError, setResetDeviceError] = useState<string | null>(null);

  const loadUsers = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = new URLSearchParams({
          search,
          positionId: positionFilter,
          siteId: siteFilter,
          status: statusFilter,
        });
        const res = await fetch(`/api/admin/users?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.users) setUsers(json.users);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, positionFilter, siteFilter, statusFilter]
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/profile", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/admin/positions").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/sites").then((r) => (r.ok ? r.json() : null)),
    ]).then(([prof, p, st]) => {
      const role =
        prof?.user?.role === "EKSEKUTIF" ? "EKSEKUTIF" : "ADMIN";
      setViewerRole(role);
      if (p?.positions) setPositions(p.positions);
      if (st?.sites) setSites(st.sites);
      if (role === "ADMIN") {
        fetch("/api/admin/shifts")
          .then((r) => (r.ok ? r.json() : null))
          .then((sh) => {
            if (sh?.shifts) setShifts(sh.shifts);
          })
          .catch(() => {});
      }
    });
  }, []);

  useEffect(() => {
    loadUsers(false);
  }, [loadUsers]);

  useEffect(() => {
    if (!resetTarget && !deleteTarget) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (resetTarget && !resetting) {
        setResetTarget(null);
        setResetSuccess(false);
        setResetError(null);
      }
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
        setDeleteError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [resetTarget, resetting, deleteTarget, deleting]);

  function openCreate() {
    setEditing(null);
    setErrorMsg(null);
    setForm({
      nik: "",
      name: "",
      gender: "LAKI_LAKI",
      email: "",
      phone: "",
      companyName: "Dapensi Trio Usaha",
      positionId: positions[0] ? String(positions[0].id) : "",
      siteId: sites[0] ? String(sites[0].id) : "",
      shiftId: shifts[0] ? String(shifts[0].id) : "",
      password: "",
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEdit(u: EmployeeRow) {
    setEditing(u);
    setErrorMsg(null);
    setForm({
      nik: u.nik,
      name: u.name,
      gender: u.gender ?? "LAKI_LAKI",
      email: u.email ?? "",
      phone: u.phone ?? "",
      companyName: u.companyName ?? "Dapensi Trio Usaha",
      positionId: u.positionId ? String(u.positionId) : "",
      siteId: u.siteId ? String(u.siteId) : "",
      shiftId: u.shiftId ? String(u.shiftId) : "",
      password: "",
      isActive: u.isActive,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        nik: form.nik,
        name: form.name,
        gender: form.gender,
        email: form.email || null,
        phone: form.phone || null,
        companyName: form.companyName,
        positionId: form.positionId ? Number(form.positionId) : null,
        siteId: form.siteId ? Number(form.siteId) : null,
        shiftId: form.shiftId ? Number(form.shiftId) : null,
        isActive: form.isActive,
        ...(editing
          ? form.password
            ? { resetPassword: form.password }
            : {}
          : { password: form.password || "bbpom123" }),
      };

      const res = await fetch(
        editing ? `/api/admin/users/${editing.id}` : "/api/admin/users",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Gagal menyimpan data karyawan.");
      } else {
        setModalOpen(false);
        loadUsers(true);
      }
    } finally {
      setSaving(false);
    }
  }

  function openDeleteModal(u: EmployeeRow) {
    setDeleteTarget(u);
    setDeleteError(null);
  }

  function closeDeleteModal() {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(json.error || "Gagal menghapus data karyawan.");
      } else {
        setDeleteTarget(null);
        loadUsers(true);
      }
    } catch {
      setDeleteError("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  function openResetModal(u: EmployeeRow) {
    setResetTarget(u);
    setResetSuccess(false);
    setResetError(null);
  }

  function closeResetModal() {
    if (resetting) return;
    setResetTarget(null);
    setResetSuccess(false);
    setResetError(null);
  }

  async function confirmQuickReset() {
    if (!resetTarget) return;
    setResetting(true);
    setResetError(null);
    try {
      const res = await fetch(`/api/admin/users/${resetTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetPassword: "bbpom123" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetError(json.error || "Gagal mereset password karyawan.");
      } else {
        setResetSuccess(true);
      }
    } catch {
      setResetError("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setResetting(false);
    }
  }

  async function confirmResetDevice() {
    if (!resetDeviceTarget) return;
    setResettingDevice(true);
    setResetDeviceError(null);
    try {
      const res = await fetch(`/api/admin/users/${resetDeviceTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetDevice: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResetDeviceError(json.error || "Gagal mereset perangkat karyawan.");
      } else {
        setResetDeviceTarget(null);
        loadUsers(true);
      }
    } catch {
      setResetDeviceError("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setResettingDevice(false);
    }
  }

  const activeCount = users.filter((u) => u.isActive).length;
  const inactiveCount = users.length - activeCount;

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Banner (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <Users className="w-3.5 h-3.5" />
              {isEksekutif
                ? "Daftar Tenaga Alih Daya (Hanya Lihat)"
                : "Manajemen Tenaga Alih Daya"}
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Data Karyawan Outsourcing
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              {isEksekutif
                ? "Pantau daftar karyawan outsourcing, jabatan tugas, lokasi penempatan, shift kerja, serta status perangkat dan aplikasi PWA."
                : "Kelola akun karyawan, jabatan tugas, lokasi penempatan, pengaturan shift kerja, serta reset kata sandi dengan mudah."}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              {!isEksekutif && viewerRole === "ADMIN" && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Karyawan
                </button>
              )}
              <button
                type="button"
                onClick={() => loadUsers(true)}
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
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Total Data
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {users.length}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">Aktif</p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {activeCount}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Nonaktif
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {inactiveCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section
        style={{ animationDelay: "80ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Cari Nama, NIK, atau Email
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#008fa6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama, NIK, atau email..."
              className="w-full pl-8 pr-3 py-2 rounded-2xl border border-[#bfeaf2] bg-white/85 text-xs text-[#0f2a33] placeholder:text-[#567079]/65 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Filter Jabatan
          </label>
          <select
            value={positionFilter}
            onChange={(e) => setPositionFilter(e.target.value)}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          >
            <option value="all">Semua Jabatan</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Filter Lokasi Site
          </label>
          <select
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          >
            <option value="all">Semua Lokasi</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
            Status Akun
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white/85 px-3 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </section>

      {/* Table */}
      <section
        style={{ animationDelay: "140ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Daftar Karyawan Terdaftar
            </h2>
            <p className="text-[11px] text-[#567079]">
              {isEksekutif
                ? "Mode hanya lihat — seluruh data akun, penempatan, dan perangkat karyawan"
                : "Klik tombol edit, reset kata sandi, atau hapus pada kolom aksi"}
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
            {users.length} Karyawan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3.5 font-bold">
                  Karyawan &amp; Kontak
                </th>
                <th className="text-left px-4 py-3.5 font-bold">NIK</th>
                <th className="text-center px-3 py-3.5 font-bold">L/P</th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Jabatan &amp; PT
                </th>
                <th className="text-left px-4 py-3.5 font-bold">
                  Lokasi &amp; Shift
                </th>
                <th className="text-left px-4 py-3.5 font-bold">Perangkat HP</th>
                <th className="text-center px-3 py-3.5 font-bold">Status</th>
                {!isEksekutif && viewerRole === "ADMIN" && (
                  <th className="text-center px-4 py-3.5 font-bold">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {loading ? (
                <tr>
                  <td
                    colSpan={!isEksekutif && viewerRole === "ADMIN" ? 8 : 7}
                    className="p-10 text-center text-[#567079]"
                  >
                    Memuat data karyawan...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td
                    colSpan={!isEksekutif && viewerRole === "ADMIN" ? 8 : 7}
                    className="p-10 text-center text-[#567079]"
                  >
                    Tidak ada karyawan ditemukan untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const avatarSrc = getAvatarImage(
                    u.position?.name,
                    u.gender,
                    u.avatarUrl
                  );
                  const isSecurity = (u.position?.name || "")
                    .toLowerCase()
                    .includes("security");

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-[#f4fafc] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="w-10 h-10 rounded-xl bg-white border border-[#bfeaf2] overflow-hidden shrink-0 shadow-2xs">
                            <img
                              src={avatarSrc}
                              alt={u.name}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#0f2a33] truncate">
                              {u.name}
                            </p>
                            <p className="text-[11px] text-[#567079] truncate">
                              {u.email || u.phone || "-"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="font-mono font-semibold text-[#0f2a33] bg-[#f3fafc] border border-[#bfeaf2]/80 px-2.5 py-1 rounded-lg whitespace-nowrap">
                          {u.nik}
                        </span>
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <span
                          className={`inline-block w-7 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            u.gender === "PEREMPUAN"
                              ? "bg-pink-50 text-pink-700 border-pink-200"
                              : u.gender === "LAKI_LAKI"
                                ? "bg-[#e6f7fa] text-[#007c92] border-[#bfeaf2]"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                          }`}
                        >
                          {u.gender === "LAKI_LAKI"
                            ? "L"
                            : u.gender === "PEREMPUAN"
                              ? "P"
                              : "-"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] text-[11px] font-bold">
                          {u.position?.name ?? "-"}
                        </span>
                        <p className="text-[10px] text-[#567079] mt-1 whitespace-nowrap">
                          {u.companyName || "-"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-bold text-[#0f2a33] flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#008fa6] shrink-0" />
                          {u.site?.name ?? "-"}
                        </p>
                        <p className="text-[11px] text-[#567079] mt-0.5">
                          {isSecurity
                            ? "Rolling Shift (Pagi / Malam)"
                            : (u.shift?.name ?? "-")}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {u.hasBoundDevice ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                <Smartphone className="w-3 h-3" />
                                Terkunci
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-semibold">
                                Belum Terikat
                              </span>
                            )}
                            {u.pwaInstalledAt ? (
                              <span
                                title={`Dipasang (${u.pwaPlatform || "standalone"})`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] text-[10px] font-extrabold"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                PWA Terpasang
                              </span>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                                Belum Install
                              </span>
                            )}
                          </div>
                          {u.hasBoundDevice && (
                            <p
                              title={u.boundDeviceName || ""}
                              className="text-[10px] text-[#567079] max-w-[175px] truncate"
                            >
                              {u.boundDeviceName || "Perangkat Terdaftar"}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {u.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>

                      {!isEksekutif && viewerRole === "ADMIN" && (
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              title="Edit data karyawan"
                              className="p-2 rounded-xl bg-white/85 hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] transition shadow-2xs"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!u.hasBoundDevice && !u.pwaInstalledAt}
                              onClick={() => {
                                setResetDeviceTarget(u);
                                setResetDeviceError(null);
                              }}
                              title={
                                u.hasBoundDevice || u.pwaInstalledAt
                                  ? "Reset ikatan perangkat HP & status PWA"
                                  : "Belum ada perangkat terikat"
                              }
                              className="p-2 rounded-xl bg-[#e6f7fa] hover:bg-[#cfeef5] text-[#007c92] border border-[#bfeaf2] transition shadow-2xs disabled:opacity-40 disabled:pointer-events-none"
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openResetModal(u)}
                              title="Reset Password ke bbpom123"
                              className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition shadow-2xs"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteModal(u)}
                              title="Hapus karyawan"
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition shadow-2xs"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#0f2a33]">
                  {editing ? "Edit Karyawan" : "Tambah Karyawan Baru"}
                </h2>
                <p className="text-[11px] text-[#567079]">
                  Lengkapi identitas, jabatan, penempatan lokasi, dan shift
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
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-semibold">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  NIK (16 Digit)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={form.nik}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      nik: e.target.value.replace(/\D/g, "").slice(0, 16),
                    })
                  }
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Jenis Kelamin
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                >
                  <option value="LAKI_LAKI">Laki - Laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  No. HP / WhatsApp
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Perusahaan Outsourcing
                </label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) =>
                    setForm({ ...form, companyName: e.target.value })
                  }
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Jabatan
                </label>
                <select
                  value={form.positionId}
                  onChange={(e) =>
                    setForm({ ...form, positionId: e.target.value })
                  }
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                >
                  <option value="">-- Pilih Jabatan --</option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Lokasi Penempatan
                </label>
                <select
                  value={form.siteId}
                  onChange={(e) => setForm({ ...form, siteId: e.target.value })}
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                >
                  <option value="">-- Pilih Site --</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Shift Kerja
                </label>
                <select
                  value={form.shiftId}
                  onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                >
                  <option value="">-- Pilih Shift --</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-[#0f2a33] mb-1">
                  {editing ? "Password Baru (opsional)" : "Password Awal"}
                </label>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={
                    editing ? "Kosongkan jika tetap" : "Default: bbpom123"
                  }
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>

              {editing && (
                <div className="sm:col-span-2 flex items-center gap-2.5 pt-1">
                  <input
                    id="isActive"
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm({ ...form, isActive: e.target.checked })
                    }
                    className="w-4 h-4 rounded accent-[#008fa6]"
                  />
                  <label
                    htmlFor="isActive"
                    className="font-bold text-[#0f2a33] cursor-pointer"
                  >
                    Akun Karyawan Aktif
                  </label>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-sm transition disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan Data Karyawan"}
            </button>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Reset Password */}
      {resetTarget && (
        <div
          onClick={closeResetModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-modal-title"
          className="fixed inset-0 z-[100] bg-[#0b2830]/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-up w-full max-w-[380px] bg-white rounded-3xl p-6 shadow-2xl border border-[#d4ecf2] text-center space-y-4"
          >
            {resetSuccess ? (
              <>
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>

                <div className="space-y-1">
                  <h2
                    id="reset-password-modal-title"
                    className="text-base font-extrabold text-[#0f2a33]"
                  >
                    Password Berhasil Direset
                  </h2>
                  <p className="text-xs text-[#567079] leading-relaxed">
                    Password akun{" "}
                    <span className="font-bold text-[#0f2a33]">
                      {resetTarget.name}
                    </span>{" "}
                    telah direset ke password default{" "}
                    <span className="font-mono font-bold text-[#006b7f] bg-[#e6f7fa] border border-[#bfeaf2] px-1.5 py-0.5 rounded">
                      bbpom123
                    </span>
                    .
                  </p>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={closeResetModal}
                    className="w-full py-3 px-4 rounded-full bg-[#007c92] hover:bg-[#00687a] active:scale-[0.98] text-white text-xs font-bold shadow-xs transition"
                  >
                    Tutup
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                  <KeyRound className="w-6 h-6" />
                </div>

                <div className="space-y-1.5">
                  <h2
                    id="reset-password-modal-title"
                    className="text-base font-extrabold text-[#0f2a33]"
                  >
                    Yakin Ingin Reset Password?
                  </h2>
                  <p className="text-xs text-[#567079] leading-relaxed">
                    Apakah Anda yakin ingin mereset password untuk{" "}
                    <span className="font-bold text-[#0f2a33]">
                      {resetTarget.name}
                    </span>{" "}
                    <span className="font-mono text-[#567079]">
                      ({resetTarget.nik})
                    </span>
                    ? Password akan diubah kembali menjadi{" "}
                    <span className="font-mono font-bold text-[#006b7f] bg-[#e6f7fa] border border-[#bfeaf2] px-1.5 py-0.5 rounded">
                      bbpom123
                    </span>
                    .
                  </p>
                </div>

                {resetError && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium text-left">
                    {resetError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={closeResetModal}
                    className="py-3 px-4 rounded-full border border-[#bfeaf2] bg-white hover:bg-[#e6f7fa] text-[#006b7f] text-xs font-bold transition disabled:opacity-60"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={confirmQuickReset}
                    className="py-3 px-4 rounded-full bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white text-xs font-bold shadow-md shadow-amber-600/20 transition disabled:opacity-60"
                  >
                    {resetting ? "Mereset..." : "Ya, Reset"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Reset Perangkat */}
      {resetDeviceTarget && (
        <div
          onClick={() => !resettingDevice && setResetDeviceTarget(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] bg-[#0b2830]/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-up w-full max-w-[390px] bg-white rounded-3xl p-6 shadow-2xl border border-[#d4ecf2] text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-[#e6f7fa] border border-[#bfeaf2] text-[#007c92] flex items-center justify-center mx-auto">
              <Smartphone className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Reset Ikatan Perangkat HP?
              </h2>
              <p className="text-xs text-[#567079] leading-relaxed">
                Kunci perangkat{" "}
                <span className="font-bold text-[#0f2a33]">
                  {resetDeviceTarget.boundDeviceName || "terdaftar"}
                </span>{" "}
                serta riwayat instalasi PWA untuk{" "}
                <span className="font-bold text-[#0f2a33]">
                  {resetDeviceTarget.name}
                </span>{" "}
                akan direset agar dapat mengikat HP dan status instalasi baru
                saat login berikutnya.
              </p>
            </div>

            {resetDeviceError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium text-left">
                {resetDeviceError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={resettingDevice}
                onClick={() => setResetDeviceTarget(null)}
                className="py-3 px-4 rounded-full border border-[#bfeaf2] bg-white hover:bg-[#e6f7fa] text-[#006b7f] text-xs font-bold transition disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resettingDevice}
                onClick={confirmResetDevice}
                className="py-3 px-4 rounded-full bg-[#007c92] hover:bg-[#00687a] active:scale-[0.98] text-white text-xs font-bold shadow-xs transition disabled:opacity-60"
              >
                {resettingDevice ? "Mereset..." : "Ya, Reset HP"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Karyawan */}
      {deleteTarget && (
        <div
          onClick={closeDeleteModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-employee-modal-title"
          className="fixed inset-0 z-[100] bg-[#0b2830]/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-up w-full max-w-[380px] bg-white rounded-3xl p-6 shadow-2xl border border-[#d4ecf2] text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h2
                id="delete-employee-modal-title"
                className="text-base font-extrabold text-[#0f2a33]"
              >
                Yakin Ingin Menghapus Data?
              </h2>
              <p className="text-xs text-[#567079] leading-relaxed">
                Apakah Anda benar-benar yakin ingin menghapus data karyawan{" "}
                <span className="font-bold text-[#0f2a33]">
                  {deleteTarget.name}
                </span>{" "}
                <span className="font-mono text-[#567079]">
                  ({deleteTarget.nik})
                </span>
                ? Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
              </p>
            </div>

            {deleteError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium text-left">
                {deleteError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={closeDeleteModal}
                className="py-3 px-4 rounded-full border border-[#bfeaf2] bg-white hover:bg-[#e6f7fa] text-[#006b7f] text-xs font-bold transition disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="py-3 px-4 rounded-full bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white text-xs font-bold shadow-md shadow-rose-600/20 transition disabled:opacity-60"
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