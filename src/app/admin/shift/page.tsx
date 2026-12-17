"use client";

import { useEffect, useState } from "react";
import { Briefcase, Clock, Edit2, Moon, Plus, Trash2, X } from "lucide-react";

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

export default function AdminShiftAndPositionPage() {
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Shift modal
  const [shiftModal, setShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftRow | null>(null);
  const [shiftForm, setShiftForm] = useState({
    name: "",
    startTime: "07:30",
    endTime: "16:30",
    isOvernight: false,
    lateToleranceMinutes: "15",
  });

  // Position modal
  const [posModal, setPosModal] = useState(false);
  const [editingPos, setEditingPos] = useState<PositionRow | null>(null);
  const [posForm, setPosForm] = useState({
    name: "",
    description: "",
    allowOutsideRadius: false,
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [shRes, posRes] = await Promise.all([
        fetch("/api/admin/shifts").then((r) => r.json()),
        fetch("/api/admin/positions").then((r) => r.json()),
      ]);
      if (shRes.shifts) setShifts(shRes.shifts);
      if (posRes.positions) setPositions(posRes.positions);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveShift(e: React.FormEvent) {
    e.preventDefault();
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
    if (res.ok) {
      setShiftModal(false);
      loadAll();
    }
  }

  async function deleteShift(s: ShiftRow) {
    if (!confirm(`Hapus shift "${s.name}"?`)) return;
    await fetch(`/api/admin/shifts/${s.id}`, { method: "DELETE" });
    loadAll();
  }

  async function savePos(e: React.FormEvent) {
    e.preventDefault();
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
    if (res.ok) {
      setPosModal(false);
      loadAll();
    }
  }

  async function deletePos(p: PositionRow) {
    if (!confirm(`Hapus jabatan "${p.name}"?`)) return;
    await fetch(`/api/admin/positions/${p.id}`, { method: "DELETE" });
    loadAll();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Master Jabatan & Shift Kerja
        </h1>
        <p className="text-sm text-slate-500">
          Atur jam kerja reguler, shift pagi/malam Security, dan daftar jabatan
        </p>
      </div>

      {/* Section Shift */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-600" />
            Daftar Shift Kerja
          </h2>
          <button
            type="button"
            onClick={() => {
              setEditingShift(null);
              setShiftForm({
                name: "",
                startTime: "07:30",
                endTime: "16:30",
                isOvernight: false,
                lateToleranceMinutes: "15",
              });
              setShiftModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Shift
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {loading ? (
            <div className="h-28 rounded-2xl bg-slate-200 animate-pulse" />
          ) : (
            shifts.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      {s.name}
                      {s.isOvernight && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                          <Moon className="w-2.5 h-2.5" /> Lintas Hari
                        </span>
                      )}
                    </h3>
                    <p className="text-lg font-extrabold font-mono text-teal-700 mt-1">
                      {s.startTime} - {s.endTime}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingShift(s);
                        setShiftForm({
                          name: s.name,
                          startTime: s.startTime,
                          endTime: s.endTime,
                          isOvernight: s.isOvernight,
                          lateToleranceMinutes: String(s.lateToleranceMinutes),
                        });
                        setShiftModal(true);
                      }}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-600"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteShift(s)}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-xs text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
                  <span>Toleransi: {s.lateToleranceMinutes} menit</span>
                  <span className="font-semibold text-slate-700">
                    {s._count.users} karyawan
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Section Jabatan */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-teal-600" />
            Master Jabatan Outsourcing
          </h2>
          <button
            type="button"
            onClick={() => {
              setEditingPos(null);
              setPosForm({
                name: "",
                description: "",
                allowOutsideRadius: false,
              });
              setPosModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Jabatan
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="text-left px-5 py-3 font-semibold">Nama Jabatan</th>
                <th className="text-left px-5 py-3 font-semibold">Keterangan</th>
                <th className="text-center px-4 py-3 font-semibold">
                  Aturan Lokasi
                </th>
                <th className="text-center px-4 py-3 font-semibold">
                  Jumlah Karyawan
                </th>
                <th className="text-center px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {positions.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-bold text-slate-900">{p.name}</td>
                  <td className="px-5 py-3 text-slate-600">
                    {p.description || "-"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-semibold ${
                        p.allowOutsideRadius
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {p.allowOutsideRadius
                        ? "Boleh Luar Radius"
                        : "Wajib di Lokasi"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-bold text-slate-800">
                    {p._count.users}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPos(p);
                          setPosForm({
                            name: p.name,
                            description: p.description ?? "",
                            allowOutsideRadius: p.allowOutsideRadius,
                          });
                          setPosModal(true);
                        }}
                        className="p-1.5 rounded-lg bg-slate-100 text-slate-700"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePos(p)}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Shift */}
      {shiftModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={saveShift}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingShift ? "Edit Shift" : "Tambah Shift Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setShiftModal(false)}
                className="p-1.5 rounded-full bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Nama Shift</label>
              <input
                type="text"
                value={shiftForm.name}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, name: e.target.value })
                }
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Jam Masuk</label>
                <input
                  type="time"
                  value={shiftForm.startTime}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, startTime: e.target.value })
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Jam Pulang</label>
                <input
                  type="time"
                  value={shiftForm.endTime}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, endTime: e.target.value })
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={shiftForm.isOvernight}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, isOvernight: e.target.checked })
                }
              />
              Shift Malam / Lintas Hari (contoh: 19:00 - 07:00)
            </label>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-teal-600 text-white font-bold"
            >
              Simpan Shift
            </button>
          </form>
        </div>
      )}

      {/* Modal Jabatan */}
      {posModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={savePos}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingPos ? "Edit Jabatan" : "Tambah Jabatan Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setPosModal(false)}
                className="p-1.5 rounded-full bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Nama Jabatan</label>
              <input
                type="text"
                value={posForm.name}
                onChange={(e) => setPosForm({ ...posForm, name: e.target.value })}
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Keterangan</label>
              <input
                type="text"
                value={posForm.description}
                onChange={(e) =>
                  setPosForm({ ...posForm, description: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={posForm.allowOutsideRadius}
                onChange={(e) =>
                  setPosForm({
                    ...posForm,
                    allowOutsideRadius: e.target.checked,
                  })
                }
              />
              Izinkan absen di luar radius site
            </label>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-slate-900 text-white font-bold"
            >
              Simpan Jabatan
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
