"use client";

import { useCallback, useEffect, useState } from "react";
import { Edit2, KeyRound, Plus, Search, Trash2, X } from "lucide-react";

interface EmployeeRow {
  id: number;
  nik: string;
  name: string;
  gender: "LAKI_LAKI" | "PEREMPUAN" | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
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
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [positionFilter, setPositionFilter] = useState("all");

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

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        positionId: positionFilter,
      });
      const res = await fetch(`/api/admin/users?${qs.toString()}`);
      const json = await res.json();
      if (json.users) setUsers(json.users);
    } finally {
      setLoading(false);
    }
  }, [search, positionFilter]);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/positions").then((r) => r.json()),
      fetch("/api/admin/sites").then((r) => r.json()),
      fetch("/api/admin/shifts").then((r) => r.json()),
    ]).then(([p, st, sh]) => {
      if (p.positions) setPositions(p.positions);
      if (st.sites) setSites(st.sites);
      if (sh.shifts) setShifts(sh.shifts);
    });
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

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
        loadUsers();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(u: EmployeeRow) {
    if (!confirm(`Hapus permanen data ${u.name}?`)) return;
    const res = await fetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
    if (res.ok) loadUsers();
  }

  async function handleQuickReset(u: EmployeeRow) {
    if (!confirm(`Reset password ${u.name} menjadi "bbpom123"?`)) return;
    await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetPassword: "bbpom123" }),
    });
    alert(`Password ${u.name} berhasil direset ke "bbpom123".`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Data Karyawan Outsourcing
          </h1>
          <p className="text-sm text-slate-500">
            Kelola akun, jabatan, penempatan site, dan shift kerja ({users.length} karyawan)
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Tambah Karyawan
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIK, atau email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
        </div>
        <select
          value={positionFilter}
          onChange={(e) => setPositionFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
        >
          <option value="all">Semua Jabatan</option>
          {positions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Nama & Email</th>
                <th className="text-left px-4 py-3 font-semibold">NIK</th>
                <th className="text-center px-3 py-3 font-semibold">L/P</th>
                <th className="text-left px-4 py-3 font-semibold">Jabatan</th>
                <th className="text-left px-4 py-3 font-semibold">Site & Shift</th>
                <th className="text-center px-3 py-3 font-semibold">Status</th>
                <th className="text-center px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    Memuat data karyawan...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    Tidak ada karyawan ditemukan.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {u.email || "-"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {u.nik}
                    </td>
                    <td className="px-3 py-3 text-center text-slate-600">
                      {u.gender === "LAKI_LAKI"
                        ? "L"
                        : u.gender === "PEREMPUAN"
                          ? "P"
                          : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 font-semibold">
                        {u.position?.name ?? "-"}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {u.companyName}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">
                        {u.site?.name ?? "-"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {(u.position?.name || "").toLowerCase().includes("security")
                          ? "Rolling Shift (Pagi / Malam)"
                          : (u.shift?.name ?? "-")}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Edit"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickReset(u)}
                          title="Reset Password ke bbpom123"
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          title="Hapus"
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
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
      </div>

      {/* Modal Tambah / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-3xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? "Edit Karyawan" : "Tambah Karyawan Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  NIK (16 Digit)
                </label>
                <input
                  type="text"
                  value={form.nik}
                  onChange={(e) => setForm({ ...form, nik: e.target.value })}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jenis Kelamin
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="LAKI_LAKI">Laki - Laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Perusahaan Outsourcing
                </label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) =>
                    setForm({ ...form, companyName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jabatan
                </label>
                <select
                  value={form.positionId}
                  onChange={(e) =>
                    setForm({ ...form, positionId: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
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
                <label className="block font-semibold text-slate-700 mb-1">
                  Lokasi Penempatan
                </label>
                <select
                  value={form.siteId}
                  onChange={(e) => setForm({ ...form, siteId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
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
                <label className="block font-semibold text-slate-700 mb-1">
                  Shift Kerja
                </label>
                <select
                  value={form.shiftId}
                  onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="">-- Pilih Shift --</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {editing ? "Password Baru (opsional)" : "Password Awal"}
                </label>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={editing ? "Kosongkan jika tetap" : "Default: bbpom123"}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              {editing && (
                <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                  <input
                    id="isActive"
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm({ ...form, isActive: e.target.checked })
                    }
                  />
                  <label htmlFor="isActive" className="font-semibold text-slate-700">
                    Akun Aktif
                  </label>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
            >
              {saving ? "Menyimpan..." : "Simpan Data Karyawan"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
