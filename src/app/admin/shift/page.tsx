"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  CalendarClock,
  Clock,
  Edit2,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getAvatarImage } from "@/lib/avatar";

interface ShiftRow {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  lateToleranceMinutes: number;
  _count: { users: number };
}

interface PositionRow {
  id: number;
  name: string;
  allowOutsideRadius: boolean;
  description: string | null;
  _count: { users: number };
}

function getShiftDurationLabel(
  startTime: string,
  endTime: string,
  isOvernight: boolean
): string {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if (
    !Number.isFinite(sh) ||
    !Number.isFinite(sm) ||
    !Number.isFinite(eh) ||
    !Number.isFinite(em)
  ) {
    return "-";
  }
  const startMin = sh * 60 + sm;
  let endMin = eh * 60 + em;
  if (isOvernight || endMin <= startMin) {
    endMin += 24 * 60;
  }
  const diff = endMin - startMin;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m > 0 ? `${h}j ${m}m` : `${h} jam`;
}

export default function AdminShiftAndPositionPage() {
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Shift modal
  const [shiftModal, setShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftRow | null>(null);
  const [shiftForm, setShiftForm] = useState({
    name: "",
    startTime: "07:30",
    endTime: "16:30",
    isOvernight: false,
    lateToleranceMinutes: "30",
  });
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [savingShift, setSavingShift] = useState(false);

  // Position modal
  const [posModal, setPosModal] = useState(false);
  const [editingPos, setEditingPos] = useState<PositionRow | null>(null);
  const [posForm, setPosForm] = useState({
    name: "",
    description: "",
    allowOutsideRadius: false,
  });
  const [posError, setPosError] = useState<string | null>(null);
  const [savingPos, setSavingPos] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "shift" | "position";
    id: number;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadAll = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const [shRes, posRes] = await Promise.all([
        fetch("/api/admin/shifts", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/positions", { cache: "no-store" }).then((r) =>
          r.json()
        ),
      ]);
      if (shRes.shifts) setShifts(shRes.shifts);
      if (posRes.positions) setPositions(posRes.positions);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  async function saveShift(e: React.FormEvent) {
    e.preventDefault();
    setSavingShift(true);
    setShiftError(null);
    try {
      const res = await fetch(
        editingShift
          ? `/api/admin/shifts/${editingShift.id}`
          : "/api/admin/shifts",
        {
          method: editingShift ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...shiftForm,
            lateToleranceMinutes: Number(shiftForm.lateToleranceMinutes),
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setShiftError(json.error || "Gagal menyimpan data shift.");
        return;
      }
      setShiftModal(false);
      loadAll(true);
    } finally {
      setSavingShift(false);
    }
  }

  async function savePos(e: React.FormEvent) {
    e.preventDefault();
    setSavingPos(true);
    setPosError(null);
    try {
      const res = await fetch(
        editingPos
          ? `/api/admin/positions/${editingPos.id}`
          : "/api/admin/positions",
        {
          method: editingPos ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(posForm),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPosError(json.error || "Gagal menyimpan data jabatan.");
        return;
      }
      setPosModal(false);
      loadAll(true);
    } finally {
      setSavingPos(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const endpoint =
        deleteTarget.type === "shift"
          ? `/api/admin/shifts/${deleteTarget.id}`
          : `/api/admin/positions/${deleteTarget.id}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(json.error || "Gagal menghapus data.");
        return;
      }
      setDeleteTarget(null);
      loadAll(true);
    } finally {
      setDeleting(false);
    }
  }

  const overnightCount = shifts.filter((s) => s.isOvernight).length;
  const outsideAllowedCount = positions.filter(
    (p) => p.allowOutsideRadius
  ).length;
  const shiftGridClass =
    shifts.length === 1
      ? "grid-cols-1"
      : shifts.length === 2
        ? "grid-cols-1 md:grid-cols-2"
        : shifts.length === 4
          ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-4"
          : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Banner */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <CalendarClock className="w-3.5 h-3.5" />
              Pengaturan Jam Kerja &amp; Posisi
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Master Jabatan &amp; Shift Kerja
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Atur jam kerja reguler, shift pagi/malam Security, batas toleransi
              keterlambatan, serta aturan geofencing untuk setiap jabatan.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditingShift(null);
                  setShiftError(null);
                  setShiftForm({
                    name: "",
                    startTime: "07:30",
                    endTime: "16:30",
                    isOvernight: false,
                    lateToleranceMinutes: "30",
                  });
                  setShiftModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                Tambah Shift
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingPos(null);
                  setPosError(null);
                  setPosForm({
                    name: "",
                    description: "",
                    allowOutsideRadius: false,
                  });
                  setPosModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#00687a] hover:bg-[#005868] border border-white/25 text-white text-xs font-bold transition"
              >
                <Plus className="w-4 h-4" />
                Tambah Jabatan
              </button>
              <button
                type="button"
                onClick={() => loadAll(true)}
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
                Total Shift
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {shifts.length}
              </p>
              <p className="text-[10px] text-cyan-100/80">
                {overnightCount} lintas hari
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">Jabatan</p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {positions.length}
              </p>
              <p className="text-[10px] text-cyan-100/80">Master posisi</p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[96px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Bebas Radius
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {outsideAllowedCount}
              </p>
              <p className="text-[10px] text-cyan-100/80">Jabatan dinas</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section Shift */}
      <section
        style={{ animationDelay: "80ms" }}
        className="animate-admin-up space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#007c92] text-white flex items-center justify-center shadow-xs">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Daftar Shift Kerja ({shifts.length})
              </h2>
              <p className="text-[11px] text-[#567079]">
                Jadwal jam masuk, pulang, dan toleransi keterlambatan
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-40 rounded-3xl bg-white" />
            ))}
          </div>
        ) : (
          <div className={`grid ${shiftGridClass} gap-4`}>
            {shifts.map((s, idx) => (
              <div
                key={s.id}
                style={{ animationDelay: `${100 + idx * 55}ms` }}
                className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 space-y-3.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        s.isOvernight
                          ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                          : "bg-[#e6f7fa] text-[#007c92] border-[#bfeaf2]"
                      }`}
                    >
                      {s.isOvernight ? (
                        <Moon className="w-4 h-4" />
                      ) : (
                        <Sun className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3
                        title={s.name}
                        className="font-extrabold text-[#0f2a33] text-sm leading-snug line-clamp-1"
                      >
                        {s.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {s.isOvernight ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                            <Moon className="w-2.5 h-2.5" />
                            Lintas Hari
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                            Harian
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-[#567079] bg-white/80 border border-[#bfeaf2]/70 px-2 py-0.5 rounded-full">
                          {getShiftDurationLabel(
                            s.startTime,
                            s.endTime,
                            s.isOvernight
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingShift(s);
                        setShiftError(null);
                        setShiftForm({
                          name: s.name,
                          startTime: s.startTime,
                          endTime: s.endTime,
                          isOvernight: s.isOvernight,
                          lateToleranceMinutes: String(s.lateToleranceMinutes),
                        });
                        setShiftModal(true);
                      }}
                      title="Edit shift"
                      className="p-1.5 rounded-xl bg-white/85 hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] transition"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          type: "shift",
                          id: s.id,
                          name: s.name,
                        })
                      }
                      title="Hapus shift"
                      className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#567079]">
                      Jam Operasional
                    </p>
                    <p className="text-lg font-extrabold font-mono text-[#007c92] mt-0.5 whitespace-nowrap">
                      {s.startTime} &ndash; {s.endTime}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] shrink-0">
                    WIB
                  </span>
                </div>

                <div className="text-[11px] text-[#567079] flex items-center justify-between gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#008fa6] shrink-0" />
                    Toleransi:{" "}
                    <strong className="text-[#0f2a33]">
                      {s.lateToleranceMinutes} mnt
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#0f2a33] whitespace-nowrap">
                    <Users className="w-3.5 h-3.5 text-[#008fa6] shrink-0" />
                    {s._count.users} karyawan
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section Jabatan */}
      <section
        style={{ animationDelay: "180ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Master Jabatan Outsourcing ({positions.length})
              </h2>
              <p className="text-[11px] text-[#567079]">
                Daftar jabatan beserta izin absensi luar radius untuk tugas
                dinas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingPos(null);
              setPosError(null);
              setPosForm({
                name: "",
                description: "",
                allowOutsideRadius: false,
              });
              setPosModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-bold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Jabatan
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eef8fb] text-[#0f2a33] text-[11px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-6 py-3.5 font-bold">
                  Nama Jabatan
                </th>
                <th className="text-left px-5 py-3.5 font-bold">Keterangan</th>
                <th className="text-center px-4 py-3.5 font-bold">
                  Aturan Lokasi
                </th>
                <th className="text-center px-4 py-3.5 font-bold">
                  Jumlah Karyawan
                </th>
                <th className="text-center px-5 py-3.5 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef6f8]">
              {positions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#567079]">
                    Belum ada master jabatan terdaftar.
                  </td>
                </tr>
              ) : (
                positions.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[#f4fafc] transition-colors"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white border border-[#bfeaf2] overflow-hidden shrink-0">
                          <img
                            src={getAvatarImage(p.name, null)}
                            alt={p.name}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <span className="font-extrabold text-[#0f2a33]">
                          {p.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#567079]">
                      {p.description || "-"}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                          p.allowOutsideRadius
                            ? "bg-sky-50 text-sky-700 border-sky-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        <MapPin className="w-3 h-3" />
                        {p.allowOutsideRadius
                          ? "Boleh Luar Radius (Dinas)"
                          : "Wajib di Lokasi"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center font-extrabold text-[#007c92] tabular-nums">
                      {p._count.users}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPos(p);
                            setPosError(null);
                            setPosForm({
                              name: p.name,
                              description: p.description ?? "",
                              allowOutsideRadius: p.allowOutsideRadius,
                            });
                            setPosModal(true);
                          }}
                          title="Edit jabatan"
                          className="p-2 rounded-xl bg-white/85 hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] transition"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: "position",
                              id: p.id,
                              name: p.name,
                            })
                          }
                          title="Hapus jabatan"
                          className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition"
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

      {/* Modal Shift */}
      {shiftModal && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <form
            onSubmit={saveShift}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#0f2a33]">
                  {editingShift ? "Edit Shift" : "Tambah Shift Baru"}
                </h3>
                <p className="text-[11px] text-[#567079]">
                  Atur jadwal jam masuk, pulang, dan toleransi telat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShiftModal(false)}
                className="p-2 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {shiftError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-rose-700 font-semibold">
                {shiftError}
              </div>
            )}

            <div>
              <label className="block font-bold text-[#0f2a33] mb-1">
                Nama Shift
              </label>
              <input
                type="text"
                value={shiftForm.name}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, name: e.target.value })
                }
                placeholder="Contoh: Reguler Cleaning Service"
                required
                className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Jam Masuk
                </label>
                <input
                  type="time"
                  value={shiftForm.startTime}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, startTime: e.target.value })
                  }
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Jam Pulang
                </label>
                <input
                  type="time"
                  value={shiftForm.endTime}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, endTime: e.target.value })
                  }
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#0f2a33] mb-1">
                Toleransi Terlambat (menit)
              </label>
              <input
                type="number"
                min={0}
                value={shiftForm.lateToleranceMinutes}
                onChange={(e) =>
                  setShiftForm({
                    ...shiftForm,
                    lateToleranceMinutes: e.target.value,
                  })
                }
                required
                className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
              />
            </div>

            <label className="flex items-center gap-2.5 font-semibold text-[#0f2a33] cursor-pointer">
              <input
                type="checkbox"
                checked={shiftForm.isOvernight}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, isOvernight: e.target.checked })
                }
                className="w-4 h-4 rounded accent-[#008fa6]"
              />
              Shift Malam / Lintas Hari (contoh: 20:00 &ndash; 08:00)
            </label>

            <button
              type="submit"
              disabled={savingShift}
              className="w-full py-3 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white font-extrabold shadow-xs transition disabled:opacity-60"
            >
              {savingShift ? "Menyimpan..." : "Simpan Shift"}
            </button>
          </form>
        </div>
      )}

      {/* Modal Jabatan */}
      {posModal && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <form
            onSubmit={savePos}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#0f2a33]">
                  {editingPos ? "Edit Jabatan" : "Tambah Jabatan Baru"}
                </h3>
                <p className="text-[11px] text-[#567079]">
                  Tentukan nama jabatan dan kebijakan lokasi absensi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPosModal(false)}
                className="p-2 rounded-full bg-white text-[#567079] hover:bg-[#e6f7fa] border border-[#bfeaf2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {posError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-rose-700 font-semibold">
                {posError}
              </div>
            )}

            <div>
              <label className="block font-bold text-[#0f2a33] mb-1">
                Nama Jabatan
              </label>
              <input
                type="text"
                value={posForm.name}
                onChange={(e) =>
                  setPosForm({ ...posForm, name: e.target.value })
                }
                required
                className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0f2a33] mb-1">
                Keterangan
              </label>
              <input
                type="text"
                value={posForm.description}
                onChange={(e) =>
                  setPosForm({ ...posForm, description: e.target.value })
                }
                placeholder="Deskripsi singkat bidang tugas..."
                className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
              />
            </div>

            <label className="flex items-center gap-2.5 font-semibold text-[#0f2a33] cursor-pointer">
              <input
                type="checkbox"
                checked={posForm.allowOutsideRadius}
                onChange={(e) =>
                  setPosForm({
                    ...posForm,
                    allowOutsideRadius: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded accent-[#008fa6]"
              />
              Izinkan absen di luar radius site (Mode Dinas)
            </label>

            <button
              type="submit"
              disabled={savingPos}
              className="w-full py-3 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white font-extrabold shadow-xs transition disabled:opacity-60"
            >
              {savingPos ? "Menyimpan..." : "Simpan Jabatan"}
            </button>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          onClick={() => !deleting && setDeleteTarget(null)}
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
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Hapus {deleteTarget.type === "shift" ? "Shift" : "Jabatan"}?
              </h2>
              <p className="text-xs text-[#567079] leading-relaxed">
                Anda yakin ingin menghapus{" "}
                <span className="font-bold text-[#0f2a33]">
                  {deleteTarget.name}
                </span>
                ? Tindakan ini tidak dapat dibatalkan.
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
                onClick={() => setDeleteTarget(null)}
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