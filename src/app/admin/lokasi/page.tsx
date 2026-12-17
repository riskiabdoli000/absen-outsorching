"use client";

import { useEffect, useState } from "react";
import {
  Edit2,
  ExternalLink,
  LocateFixed,
  MapPin,
  Plus,
  Users,
  X,
} from "lucide-react";

interface SiteRow {
  id: number;
  name: string;
  clientName: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
  _count: { users: number };
}

export default function AdminLokasiPage() {
  const [sites, setSites] = useState<SiteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SiteRow | null>(null);

  const [form, setForm] = useState({
    name: "",
    clientName: "",
    address: "",
    latitude: "-3.0168",
    longitude: "104.7736",
    radiusMeters: "150",
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  async function loadSites() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/sites");
      const json = await res.json();
      if (json.sites) setSites(json.sites);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSites();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({
      name: "",
      clientName: "",
      address: "",
      latitude: "-3.0168",
      longitude: "104.7736",
      radiusMeters: "150",
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEdit(s: SiteRow) {
    setEditing(s);
    setForm({
      name: s.name,
      clientName: s.clientName,
      address: s.address,
      latitude: String(s.latitude),
      longitude: String(s.longitude),
      radiusMeters: String(s.radiusMeters),
      isActive: s.isActive,
    });
    setModalOpen(true);
  }

  function useCurrentGps() {
    if (!navigator.geolocation) {
      alert("Browser tidak mendukung GPS.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
      },
      () => alert("Gagal mengambil GPS. Pastikan izin lokasi aktif."),
      { enableHighAccuracy: true }
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/admin/sites/${editing.id}` : "/api/admin/sites",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            clientName: form.clientName,
            address: form.address,
            latitude: Number(form.latitude),
            longitude: Number(form.longitude),
            radiusMeters: Number(form.radiusMeters),
            isActive: form.isActive,
          }),
        }
      );
      if (res.ok) {
        setModalOpen(false);
        loadSites();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Lokasi Penempatan & Geofencing
          </h1>
          <p className="text-sm text-slate-500">
            Atur titik koordinat GPS dan batas radius absensi karyawan
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Tambah Lokasi Site
        </button>
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-slate-200 animate-pulse" />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {sites.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-teal-600" />
                    {s.name}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {s.clientName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(s)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-600">{s.address}</p>

              <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div>
                  <p className="text-[11px] text-slate-400">Koordinat</p>
                  <p className="font-mono font-semibold text-slate-800 truncate">
                    {s.latitude}, {s.longitude}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Radius Maks.</p>
                  <p className="font-bold text-teal-700">{s.radiusMeters} meter</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Karyawan</p>
                  <p className="font-bold text-slate-800 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {s._count.users}
                  </p>
                </div>
              </div>

              <a
                href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
              >
                Lihat Titik di Google Maps
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? "Edit Lokasi Site" : "Tambah Lokasi Site"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Lokasi / Proyek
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
                  Nama Instansi / Klien
                </label>
                <input
                  type="text"
                  value={form.clientName}
                  onChange={(e) =>
                    setForm({ ...form, clientName: e.target.value })
                  }
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Alamat Lengkap
                </label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-bold text-slate-700">Koordinat GPS</span>
                <button
                  type="button"
                  onClick={useCurrentGps}
                  className="text-teal-700 font-semibold flex items-center gap-1 hover:underline"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Ambil Lokasi Saat Ini
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.latitude}
                    onChange={(e) =>
                      setForm({ ...form, latitude: e.target.value })
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.longitude}
                    onChange={(e) =>
                      setForm({ ...form, longitude: e.target.value })
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Radius (m)
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={form.radiusMeters}
                    onChange={(e) =>
                      setForm({ ...form, radiusMeters: e.target.value })
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 font-mono"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
            >
              {saving ? "Menyimpan..." : "Simpan Lokasi"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
