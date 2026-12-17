"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileClock,
  Users,
  UserX,
} from "lucide-react";
import { formatTimeWib } from "@/lib/time";

interface OverviewData {
  todayDate: string;
  stats: {
    totalEmployees: number;
    hadir: number;
    terlambat: number;
    izin: number;
    belumAbsen: number;
    pendingLeaves: number;
  };
  positionBreakdown: Array<{
    id: number;
    name: string;
    total: number;
    hadir: number;
    terlambat: number;
    izin: number;
    belumAbsen: number;
  }>;
  recentAttendances: Array<{
    id: number;
    checkInTime: string | null;
    checkOutTime: string | null;
    status: string;
    user: {
      name: string;
      nik: string;
      position: { name: string } | null;
    };
    shift: { name: string } | null;
  }>;
  absentToday: Array<{
    id: number;
    nik: string;
    name: string;
    position: string;
    shift: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((json) => {
        if (!json.error) setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">
        Gagal memuat ringkasan dashboard.
      </div>
    );
  }

  const { stats, positionBreakdown, recentAttendances, absentToday } = data;

  const kpiCards = [
    {
      label: "Total Karyawan",
      value: stats.totalEmployees,
      icon: Users,
      color: "text-slate-700 bg-slate-100",
    },
    {
      label: "Hadir Tepat Waktu",
      value: stats.hadir,
      icon: CheckCircle2,
      color: "text-emerald-700 bg-emerald-100",
    },
    {
      label: "Terlambat",
      value: stats.terlambat,
      icon: Clock,
      color: "text-amber-700 bg-amber-100",
    },
    {
      label: "Izin / Sakit / Cuti",
      value: stats.izin,
      icon: FileClock,
      color: "text-sky-700 bg-sky-100",
    },
    {
      label: "Belum Absen",
      value: stats.belumAbsen,
      icon: UserX,
      color: "text-rose-700 bg-rose-100",
    },
    {
      label: "Approval Pending",
      value: stats.pendingLeaves,
      icon: AlertCircle,
      color: "text-indigo-700 bg-indigo-100",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Dashboard Kehadiran Hari Ini
          </h1>
          <p className="text-sm text-slate-500">
            Tanggal: <span className="font-semibold">{data.todayDate}</span> (WIB)
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/absensi"
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition"
          >
            Monitoring Absensi
          </Link>
          <Link
            href="/admin/izin"
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
          >
            Cek Pengajuan Izin ({stats.pendingLeaves})
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs"
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.color}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-slate-900">{c.value}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                {c.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Breakdown per Jabatan */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">
            Kehadiran per Jabatan Hari Ini
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="text-left px-5 py-3 font-semibold">Jabatan</th>
                <th className="text-center px-4 py-3 font-semibold">Total</th>
                <th className="text-center px-4 py-3 font-semibold">Hadir</th>
                <th className="text-center px-4 py-3 font-semibold">Terlambat</th>
                <th className="text-center px-4 py-3 font-semibold">Izin/Cuti</th>
                <th className="text-center px-4 py-3 font-semibold">Belum Absen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {positionBreakdown.map((pos) => (
                <tr key={pos.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-slate-800">
                    {pos.name}
                  </td>
                  <td className="px-4 py-3 text-center font-bold">{pos.total}</td>
                  <td className="px-4 py-3 text-center text-emerald-700 font-semibold">
                    {pos.hadir}
                  </td>
                  <td className="px-4 py-3 text-center text-amber-700 font-semibold">
                    {pos.terlambat}
                  </td>
                  <td className="px-4 py-3 text-center text-sky-700 font-semibold">
                    {pos.izin}
                  </td>
                  <td className="px-4 py-3 text-center text-rose-700 font-semibold">
                    {pos.belumAbsen}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Aktivitas Terbaru & Belum Absen */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Aktivitas Absen Terbaru
            </h2>
            <Link
              href="/admin/absensi"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Lihat Semua
            </Link>
          </div>
          {recentAttendances.length === 0 ? (
            <p className="p-6 text-sm text-slate-500 text-center">
              Belum ada aktivitas absensi hari ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentAttendances.map((att) => (
                <div
                  key={att.id}
                  className="px-5 py-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-800">{att.user.name}</p>
                    <p className="text-slate-500">
                      {att.user.position?.name || "-"} &bull;{" "}
                      {att.shift?.name || "-"}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-slate-800 font-mono">
                      {formatTimeWib(att.checkInTime)} -{" "}
                      {formatTimeWib(att.checkOutTime)}
                    </span>
                    <div>
                      <span
                        className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          att.status === "HADIR"
                            ? "bg-emerald-100 text-emerald-800"
                            : att.status === "TERLAMBAT"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {att.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Belum Absen Hari Ini ({absentToday.length})
            </h2>
          </div>
          {absentToday.length === 0 ? (
            <p className="p-6 text-sm text-emerald-700 font-medium text-center">
              Semua karyawan aktif sudah melakukan absensi hari ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {absentToday.map((emp) => (
                <div
                  key={emp.id}
                  className="px-5 py-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-800">{emp.name}</p>
                    <p className="text-slate-500 font-mono">{emp.nik}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold text-slate-700">
                      {emp.position}
                    </span>
                    <p className="text-[11px] text-slate-400">{emp.shift}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
