"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarHeart,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { formatDateId, getWibDateString } from "@/lib/time";

interface PublicHolidayRow {
  id: number;
  date: string;
  name: string;
  source: "API" | "CUSTOM" | string;
  isActive: boolean;
  year: number;
}

export default function AdminHolidaySection({
  refreshSignal = 0,
}: {
  refreshSignal?: number;
}) {
  const currentYear = Number(getWibDateString(new Date()).slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [holidays, setHolidays] = useState<PublicHolidayRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [customDate, setCustomDate] = useState("");
  const [customName, setCustomName] = useState("");
  const [savingCustom, setSavingCustom] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const showToast = (ok: boolean, text: string) => {
    setToast({ ok, text });
    setTimeout(() => setToast(null), 3500);
  };

  const loadHolidays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/holidays?year=${year}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.holidays) setHolidays(json.holidays);
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays, refreshSignal]);

  async function handleSyncApi() {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SYNC", year }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(false, json.error || "Gagal menyinkronkan dari API.");
        return;
      }
      if (json.holidays) setHolidays(json.holidays);
      showToast(
        true,
        json.message || "Libur nasional berhasil disinkronkan dari API."
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!customDate || !customName.trim()) return;
    setSavingCustom(true);
    try {
      const res = await fetch("/api/admin/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: customDate,
          name: customName.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(false, json.error || "Gagal menyimpan libur khusus.");
        return;
      }
      setCustomDate("");
      setCustomName("");
      showToast(
        true,
        json.message || "Libur khusus BBPOM Palembang berhasil ditambahkan."
      );
      const addedYear = Number(customDate.slice(0, 4));
      if (addedYear === year) {
        await loadHolidays();
      } else if (Number.isInteger(addedYear)) {
        setYear(addedYear);
      }
    } finally {
      setSavingCustom(false);
    }
  }

  async function toggleActive(item: PublicHolidayRow) {
    try {
      const res = await fetch("/api/admin/holidays", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
      });
      if (res.ok) {
        showToast(
          true,
          !item.isActive
            ? `${item.name} diaktifkan sebagai hari libur.`
            : `${item.name} dinonaktifkan (karyawan tetap absen di tanggal ini).`
        );
        await loadHolidays();
      }
    } catch {
      showToast(false, "Gagal memperbarui status hari libur.");
    }
  }

  async function deleteCustomHoliday(item: PublicHolidayRow) {
    try {
      const res = await fetch(`/api/admin/holidays?id=${item.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast(true, `Libur khusus "${item.name}" dihapus.`);
        await loadHolidays();
      }
    } catch {
      showToast(false, "Gagal menghapus libur khusus.");
    }
  }

  const customHolidays = holidays.filter((h) => h.source === "CUSTOM");
  const apiHolidays = holidays.filter((h) => h.source !== "CUSTOM");
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];

  return (
    <section
      style={{ animationDelay: "155ms" }}
      className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 lg:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#007c92] text-white flex items-center justify-center shrink-0">
            <CalendarHeart className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0f2a33]">
              Kalender Libur Nasional (Otomatis API) &amp; Libur Khusus BBPOM
            </h2>
            <p className="text-xs text-[#567079]">
              Tanggal merah &amp; cuti bersama nasional disinkronkan otomatis
              dari API; Admin cukup menambahkan hari libur internal BBPOM
              Palembang saja (Security tetap rolling masuk)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${
                toast.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {toast.text}
            </span>
          )}

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-full border border-[#bfeaf2] bg-[#f4fafc] px-3.5 py-2 text-xs font-extrabold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25"
          >
            {yearOptions.map((y) => (
              <option key={`hol-y-${y}`} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncApi}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`}
            />
            {syncing ? "Menyinkronkan..." : "Sinkronkan API Sekarang"}
          </button>
        </div>
      </div>

      {/* Form Tambah Libur Khusus BBPOM Palembang */}
      <form
        onSubmit={handleAddCustom}
        className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 grid md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3">
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1">
            Tanggal Libur Khusus BBPOM
          </label>
          <input
            type="date"
            required
            value={customDate}
            onChange={(e) => setCustomDate(e.target.value)}
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-xs font-mono font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25"
          />
        </div>
        <div className="md:col-span-6">
          <label className="block text-[11px] font-bold text-[#0f2a33] mb-1">
            Keterangan Libur Internal / Khusus Kantor
          </label>
          <input
            type="text"
            required
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Contoh: Libur Khusus HUT BPOM / Disposisi Kepala Balai"
            className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={savingCustom}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            {savingCustom ? "Menyimpan..." : "Tambah Libur BBPOM"}
          </button>
        </div>
      </form>

      {/* Daftar Libur Khusus BBPOM & Libur Nasional Otomatis */}
      {loading ? (
        <div className="h-32 rounded-2xl bg-[#f4fafc] animate-pulse" />
      ) : (
        <div className="grid lg:grid-cols-12 gap-4">
          {/* Libur Khusus BBPOM */}
          <div className="lg:col-span-5 bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold text-[#0f2a33]">
                Libur Khusus BBPOM Palembang ({customHolidays.length})
              </p>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                Dikelola Admin
              </span>
            </div>

            {customHolidays.length === 0 ? (
              <p className="text-[11px] text-[#567079] py-4 text-center">
                Belum ada libur khusus internal BBPOM pada tahun {year}.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {customHolidays.map((h) => (
                  <div
                    key={h.id}
                    className="bg-white border border-[#dceff4] rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#0f2a33] truncate">
                        {h.name}
                      </p>
                      <p className="text-[10px] font-mono text-[#007c92]">
                        {formatDateId(`${h.date}T00:00:00Z`)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCustomHoliday(h)}
                      title="Hapus libur khusus"
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Libur Nasional & Cuti Bersama (Otomatis API) */}
          <div className="lg:col-span-7 bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#0f2a33]">
                Libur Nasional &amp; Cuti Bersama {year} ({apiHolidays.length})
              </p>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                Otomatis dari API
              </span>
            </div>

            {apiHolidays.length === 0 ? (
              <p className="text-[11px] text-[#567079] py-4 text-center">
                Belum ada data tersinkron untuk tahun {year}. Klik{" "}
                <strong>Sinkronkan API Sekarang</strong>.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {apiHolidays.map((h) => (
                  <div
                    key={h.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition ${
                      h.isActive
                        ? "bg-white border-[#dceff4]"
                        : "bg-slate-50 border-slate-200 opacity-65"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`font-bold truncate ${
                          h.isActive
                            ? "text-[#0f2a33]"
                            : "text-slate-500 line-through"
                        }`}
                        title={h.name}
                      >
                        {h.name}
                      </p>
                      <p className="text-[10px] font-mono text-[#567079]">
                        {formatDateId(`${h.date}T00:00:00Z`)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleActive(h)}
                      title={
                        h.isActive
                          ? "Klik jika BBPOM tetap masuk di tanggal ini"
                          : "Klik untuk mengaktifkan kembali sebagai hari libur"
                      }
                      className={`px-2 py-1 rounded-full text-[10px] font-extrabold border shrink-0 transition ${
                        h.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                          : "bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200"
                      }`}
                    >
                      {h.isActive ? "Libur" : "Masuk"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
