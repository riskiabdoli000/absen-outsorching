"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  ExternalLink,
  Eye,
  Plus,
  Search,
  X,
} from "lucide-react";
import {
  calculateWorkMinutes,
  formatDateId,
  formatDuration,
  formatTimeWib,
  getWibDateString,
} from "@/lib/time";

interface AttendanceRow {
  id: number;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkOutLat: number | null;
  checkOutLng: number | null;
  checkInDistance: number | null;
  checkOutDistance: number | null;
  isOutsideRadius: boolean;
  checkInPhoto: string | null;
  checkOutPhoto: string | null;
  status: string;
  notes: string | null;
  isManualCorrection: boolean;
  user: {
    id: number;
    nik: string;
    name: string;
    position: { id: number; name: string } | null;
  };
  site: { id: number; name: string };
  shift: { id: number; name: string } | null;
}

interface OptionItem {
  id: number;
  name: string;
}

export default function AdminAbsensiPage() {
  const today = getWibDateString(new Date());
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [positionId, setPositionId] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [positions, setPositions] = useState<OptionItem[]>([]);
  const [employees, setEmployees] = useState<Array<{ id: number; name: string; nik: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AttendanceRow | null>(null);

  // Modal manual attendance
  const [showManual, setShowManual] = useState(false);
  const [mUserId, setMUserId] = useState("");
  const [mDate, setMDate] = useState(today);
  const [mStatus, setMStatus] = useState("HADIR");
  const [mCheckIn, setMCheckIn] = useState("07:30");
  const [mCheckOut, setMCheckOut] = useState("16:30");
  const [mNotes, setMNotes] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        startDate,
        endDate,
        positionId,
        status: statusFilter,
        search,
      });
      const res = await fetch(`/api/admin/attendances?${qs.toString()}`);
      const json = await res.json();
      if (json.attendances) setRows(json.attendances);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, positionId, statusFilter, search]);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/positions").then((r) => r.json()),
      fetch("/api/admin/users?status=active").then((r) => r.json()),
    ]).then(([posJson, userJson]) => {
      if (posJson.positions) setPositions(posJson.positions);
      if (userJson.users) setEmployees(userJson.users);
    });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function exportCsv() {
    const headers = [
      "Tanggal",
      "NIK",
      "Nama",
      "Jabatan",
      "Site",
      "Shift",
      "Jam Masuk",
      "Jam Pulang",
      "Durasi",
      "Jarak Masuk (m)",
      "Status",
      "Catatan",
    ];
    const csvRows = rows.map((r) => {
      const dur = formatDuration(
        calculateWorkMinutes(r.checkInTime, r.checkOutTime)
      );
      return [
        r.date.slice(0, 10),
        r.user.nik,
        r.user.name,
        r.user.position?.name ?? "-",
        r.site.name,
        r.shift?.name ?? "-",
        formatTimeWib(r.checkInTime),
        formatTimeWib(r.checkOutTime),
        dur,
        r.checkInDistance ?? "-",
        r.status,
        r.notes ?? "",
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csvContent = "\uFEFF" + [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `absensi-${startDate}-sd-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    if (!mUserId) return;
    setSavingManual(true);
    try {
      const checkInIso = mCheckIn ? `${mDate}T${mCheckIn}:00+07:00` : null;
      const checkOutIso = mCheckOut ? `${mDate}T${mCheckOut}:00+07:00` : null;
      const res = await fetch("/api/admin/attendances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: Number(mUserId),
          date: mDate,
          status: mStatus,
          checkInTime: checkInIso,
          checkOutTime: checkOutIso,
          notes: mNotes || "Input manual oleh Admin",
        }),
      });
      if (res.ok) {
        setShowManual(false);
        setMNotes("");
        loadData();
      }
    } finally {
      setSavingManual(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Monitoring Absensi
          </h1>
          <p className="text-sm text-slate-500">
            Pantau kehadiran, foto selfie, koordinat lokasi, dan koreksi manual
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowManual(true)}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Input Manual
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Jabatan
          </label>
          <select
            value={positionId}
            onChange={(e) => setPositionId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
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
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
          >
            <option value="all">Semua Status</option>
            <option value="HADIR">HADIR</option>
            <option value="TERLAMBAT">TERLAMBAT</option>
            <option value="IZIN">IZIN</option>
            <option value="SAKIT">SAKIT</option>
            <option value="CUTI">CUTI</option>
            <option value="ALPHA">ALPHA</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Cari Nama / NIK
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama/NIK..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Tanggal</th>
                <th className="text-left px-4 py-3 font-semibold">Karyawan</th>
                <th className="text-left px-4 py-3 font-semibold">Jabatan</th>
                <th className="text-left px-4 py-3 font-semibold">Shift</th>
                <th className="text-center px-3 py-3 font-semibold">Masuk</th>
                <th className="text-center px-3 py-3 font-semibold">Pulang</th>
                <th className="text-center px-3 py-3 font-semibold">Jarak</th>
                <th className="text-center px-3 py-3 font-semibold">Status</th>
                <th className="text-center px-4 py-3 font-semibold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    Memuat data absensi...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    Tidak ada data absensi untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-700 whitespace-nowrap">
                      {formatDateId(r.date)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{r.user.name}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {r.user.nik}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {r.user.position?.name ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {r.shift?.name ?? "-"}
                    </td>
                    <td className="px-3 py-3 text-center font-mono font-bold text-slate-900">
                      {formatTimeWib(r.checkInTime)}
                    </td>
                    <td className="px-3 py-3 text-center font-mono font-bold text-slate-900">
                      {formatTimeWib(r.checkOutTime)}
                    </td>
                    <td className="px-3 py-3 text-center text-slate-600">
                      <span>
                        {r.checkInDistance !== null ? `${r.checkInDistance} m` : "-"}
                      </span>
                      {r.isOutsideRadius && (
                        <span className="block mt-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                          Dinas / Luar Area
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          r.status === "HADIR"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.status === "TERLAMBAT"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setSelected(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Foto & GPS
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail Foto & Koordinat */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selected.user.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {formatDateId(selected.date)} &bull; {selected.user.position?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 rounded-2xl p-3 space-y-2">
                <p className="font-bold text-slate-700">
                  Masuk: {formatTimeWib(selected.checkInTime)}
                </p>
                {selected.checkInLat && selected.checkInLng && (
                  <a
                    href={`https://www.google.com/maps?q=${selected.checkInLat},${selected.checkInLng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-teal-700 font-semibold hover:underline"
                  >
                    Buka Maps ({selected.checkInDistance} m)
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {selected.checkInPhoto ? (
                  <img
                    src={selected.checkInPhoto}
                    alt="Foto Masuk"
                    className="w-full aspect-[3/4] object-cover rounded-xl border border-slate-200"
                  />
                ) : (
                  <div className="h-32 rounded-xl bg-slate-200/60 flex items-center justify-center text-slate-400">
                    Tidak ada foto
                  </div>
                )}
              </div>

              <div className="bg-slate-50 rounded-2xl p-3 space-y-2">
                <p className="font-bold text-slate-700">
                  Pulang: {formatTimeWib(selected.checkOutTime)}
                </p>
                {selected.checkOutLat && selected.checkOutLng && (
                  <a
                    href={`https://www.google.com/maps?q=${selected.checkOutLat},${selected.checkOutLng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-teal-700 font-semibold hover:underline"
                  >
                    Buka Maps ({selected.checkOutDistance} m)
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {selected.checkOutPhoto ? (
                  <img
                    src={selected.checkOutPhoto}
                    alt="Foto Pulang"
                    className="w-full aspect-[3/4] object-cover rounded-xl border border-slate-200"
                  />
                ) : (
                  <div className="h-32 rounded-xl bg-slate-200/60 flex items-center justify-center text-slate-400">
                    Belum absen pulang
                  </div>
                )}
              </div>
            </div>

            {selected.notes && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <strong>Catatan:</strong> {selected.notes}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Input Manual */}
      {showManual && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveManual}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Input / Koreksi Absensi Manual
              </h2>
              <button
                type="button"
                onClick={() => setShowManual(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Karyawan
                </label>
                <select
                  value={mUserId}
                  onChange={(e) => setMUserId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 bg-white"
                >
                  <option value="">-- Pilih Karyawan --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.nik})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={mDate}
                    onChange={(e) => setMDate(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={mStatus}
                    onChange={(e) => setMStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  >
                    <option value="HADIR">HADIR</option>
                    <option value="TERLAMBAT">TERLAMBAT</option>
                    <option value="IZIN">IZIN</option>
                    <option value="SAKIT">SAKIT</option>
                    <option value="CUTI">CUTI</option>
                    <option value="ALPHA">ALPHA</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Jam Masuk (WIB)
                  </label>
                  <input
                    type="time"
                    value={mCheckIn}
                    onChange={(e) => setMCheckIn(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Jam Pulang (WIB)
                  </label>
                  <input
                    type="time"
                    value={mCheckOut}
                    onChange={(e) => setMCheckOut(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan Admin
                </label>
                <input
                  type="text"
                  value={mNotes}
                  onChange={(e) => setMNotes(e.target.value)}
                  placeholder="Alasan koreksi..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingManual}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
            >
              {savingManual ? "Menyimpan..." : "Simpan Absensi Manual"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
