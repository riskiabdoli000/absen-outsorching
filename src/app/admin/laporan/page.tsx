"use client";

import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { formatDuration, getWibDateString } from "@/lib/time";

interface ReportRow {
  userId: number;
  nik: string;
  name: string;
  companyName: string;
  position: string;
  site: string;
  shift: string;
  hadir: number;
  terlambat: number;
  totalMasuk: number;
  izin: number;
  sakit: number;
  cuti: number;
  alpha: number;
  totalWorkMinutes: number;
}

interface SelectOption {
  id: number;
  name: string;
}

export default function AdminLaporanPage() {
  const [month, setMonth] = useState(() =>
    getWibDateString(new Date()).slice(0, 7)
  );
  const [positionId, setPositionId] = useState("all");
  const [positions, setPositions] = useState<SelectOption[]>([]);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/positions")
      .then((r) => r.json())
      .then((j) => {
        if (j.positions) setPositions(j.positions);
      });
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ month, positionId });
      const res = await fetch(`/api/admin/reports?${qs.toString()}`);
      const json = await res.json();
      if (json.rows) setRows(json.rows);
    } finally {
      setLoading(false);
    }
  }, [month, positionId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function exportCsv() {
    const headers = [
      "NIK",
      "Nama",
      "Jabatan",
      "Perusahaan",
      "Site",
      "Shift",
      "Tepat Waktu",
      "Terlambat",
      "Total Masuk",
      "Izin",
      "Sakit",
      "Cuti",
      "Alpha",
      "Total Jam Kerja",
    ];
    const body = rows.map((r) =>
      [
        r.nik,
        r.name,
        r.position,
        r.companyName,
        r.site,
        r.shift,
        r.hadir,
        r.terlambat,
        r.totalMasuk,
        r.izin,
        r.sakit,
        r.cuti,
        r.alpha,
        formatDuration(r.totalWorkMinutes),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = "\uFEFF" + [headers.join(","), ...body].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-absensi-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Laporan Rekap Bulanan
          </h1>
          <p className="text-sm text-slate-500">
            Rekapitulasi kehadiran per karyawan untuk kebutuhan payroll & penagihan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-white"
          />
          <select
            value={positionId}
            onChange={(e) => setPositionId(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-white"
          >
            <option value="all">Semua Jabatan</option>
            {positions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Karyawan</th>
                <th className="text-left px-4 py-3 font-semibold">Jabatan</th>
                <th className="text-center px-3 py-3 font-semibold">Hadir</th>
                <th className="text-center px-3 py-3 font-semibold">Terlambat</th>
                <th className="text-center px-3 py-3 font-semibold">Total Masuk</th>
                <th className="text-center px-3 py-3 font-semibold">Izin</th>
                <th className="text-center px-3 py-3 font-semibold">Sakit</th>
                <th className="text-center px-3 py-3 font-semibold">Cuti</th>
                <th className="text-center px-3 py-3 font-semibold">Alpha</th>
                <th className="text-right px-4 py-3 font-semibold">Jam Kerja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400">
                    Menghitung rekap bulanan...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400">
                    Tidak ada data karyawan.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.userId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{r.name}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {r.nik}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-700">{r.position}</p>
                      <p className="text-[10px] text-slate-400">{r.shift}</p>
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-emerald-700">
                      {r.hadir}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-amber-700">
                      {r.terlambat}
                    </td>
                    <td className="px-3 py-3 text-center font-extrabold text-slate-900">
                      {r.totalMasuk}
                    </td>
                    <td className="px-3 py-3 text-center text-sky-700 font-semibold">
                      {r.izin}
                    </td>
                    <td className="px-3 py-3 text-center text-rose-700 font-semibold">
                      {r.sakit}
                    </td>
                    <td className="px-3 py-3 text-center text-indigo-700 font-semibold">
                      {r.cuti}
                    </td>
                    <td className="px-3 py-3 text-center text-slate-500">
                      {r.alpha}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-800">
                      {formatDuration(r.totalWorkMinutes)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
