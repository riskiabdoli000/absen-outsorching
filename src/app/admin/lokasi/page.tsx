"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Edit2,
  ExternalLink,
  Info,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  Radar,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { getAvatarImage } from "@/lib/avatar";

interface PositionSummaryItem {
  name: string;
  count: number;
  allowOutsideRadius: boolean;
  sampleGender: "LAKI_LAKI" | "PEREMPUAN" | null;
}

interface SiteRow {
  id: number;
  name: string;
  clientName: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
  _count: {
    users: number;
    totalUsers?: number;
    attendances?: number;
  };
  positionSummary?: PositionSummaryItem[];
}

const RADIUS_PRESETS = [50, 100, 150, 200, 300, 500];

export default function AdminLokasiPage() {
  const [sites, setSites] = useState<SiteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSiteId, setSelectedSiteId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Quick geofence control state
  const [draftRadius, setDraftRadius] = useState<number>(150);
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickToast, setQuickToast] = useState<string | null>(null);

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SiteRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    clientName: "",
    address: "",
    latitude: "-2.9522",
    longitude: "104.7379",
    radiusMeters: "150",
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadSites = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/sites", { cache: "no-store" });
      const json = await res.json();
      if (json.sites) {
        setSites(json.sites);
        setSelectedSiteId((prev) => {
          if (prev && json.sites.some((s: SiteRow) => s.id === prev)) {
            return prev;
          }
          return json.sites[0]?.id ?? null;
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSites();
  }, [loadSites]);

  const selectedSite =
    sites.find((s) => s.id === selectedSiteId) ?? sites[0] ?? null;

  useEffect(() => {
    if (selectedSite) {
      setDraftRadius(selectedSite.radiusMeters);
    }
  }, [selectedSite]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    setForm({
      name: "",
      clientName: "",
      address: "",
      latitude: "-2.9522",
      longitude: "104.7379",
      radiusMeters: "150",
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEdit(s: SiteRow) {
    setEditing(s);
    setFormError(null);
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
      setFormError("Browser tidak mendukung akses GPS.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormError(null);
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
      },
      () => setFormError("Gagal mengambil GPS. Pastikan izin lokasi aktif."),
      { enableHighAccuracy: true }
    );
  }

  function copyCoords(s: SiteRow) {
    const text = `${s.latitude}, ${s.longitude}`;
    navigator.clipboard?.writeText(text);
    setCopiedId(s.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function handleQuickRadiusSave() {
    if (!selectedSite) return;
    setQuickSaving(true);
    setQuickToast(null);
    try {
      const res = await fetch(`/api/admin/sites/${selectedSite.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ radiusMeters: draftRadius }),
      });
      if (res.ok) {
        setQuickToast(`Radius diperbarui menjadi ${draftRadius} meter.`);
        await loadSites();
        setTimeout(() => setQuickToast(null), 2600);
      }
    } finally {
      setQuickSaving(false);
    }
  }

  async function handleToggleActive(site: SiteRow) {
    setQuickSaving(true);
    try {
      const res = await fetch(`/api/admin/sites/${site.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !site.isActive }),
      });
      if (res.ok) {
        setQuickToast(
          !site.isActive
            ? `Lokasi "${site.name}" diaktifkan.`
            : `Lokasi "${site.name}" dinonaktifkan.`
        );
        await loadSites();
        setTimeout(() => setQuickToast(null), 2600);
      }
    } finally {
      setQuickSaving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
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
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Gagal menyimpan data lokasi.");
        return;
      }
      setModalOpen(false);
      await loadSites();
      if (json.site?.id) {
        setSelectedSiteId(json.site.id);
      }
    } finally {
      setSaving(false);
    }
  }

  const totalUsersAcrossSites = sites.reduce(
    (sum, s) => sum + (s._count?.users ?? 0),
    0
  );
  const activeSitesCount = sites.filter((s) => s.isActive).length;
  const avgRadius =
    sites.length > 0
      ? Math.round(
          sites.reduce((sum, s) => sum + s.radiusMeters, 0) / sites.length
        )
      : 0;

  const filteredSites = sites.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.clientName.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-6">
      {/* Hero Summary Banner (Solid Cyan-Teal) */}
      <section className="animate-admin-up relative rounded-[1.75rem] bg-[#007c92] border border-[#00687a] text-white overflow-hidden shadow-md p-6 lg:p-7">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#00687a] border border-white/20 px-3 py-1 rounded-full text-cyan-50">
              <Radar className="w-3.5 h-3.5" />
              Geofencing &amp; Titik Koordinat GPS
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight">
              Lokasi Penempatan &amp; Radius
            </h1>
            <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
              Atur koordinat GPS lokasi kantor, batas radius absensi karyawan,
              dan pantau peta interaktif serta distribusi personel di tiap titik
              penempatan.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#e6f7fa] active:scale-[0.98] text-[#006b7f] text-xs font-extrabold shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                Tambah Lokasi Site
              </button>
            </div>
          </div>

          {/* 3 Compact Summary Tiles */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[100px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Lokasi Aktif
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {activeSitesCount}
                <span className="text-xs font-semibold text-cyan-100/80">
                  /{sites.length}
                </span>
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[100px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Karyawan
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {totalUsersAcrossSites}
              </p>
            </div>
            <div className="bg-[#00687a] border border-white/20 rounded-2xl p-3.5 min-w-[100px]">
              <p className="text-[11px] text-cyan-100 font-semibold">
                Rata2 Radius
              </p>
              <p className="text-2xl font-extrabold mt-0.5 tabular-nums">
                {avgRadius}
                <span className="text-xs font-semibold text-cyan-100/80">
                  m
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="grid lg:grid-cols-12 gap-6 animate-pulse">
          <div className="lg:col-span-5 space-y-4">
            <div className="h-56 rounded-3xl bg-white" />
            <div className="h-44 rounded-3xl bg-white" />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <div className="h-96 rounded-3xl bg-white" />
            <div className="h-44 rounded-3xl bg-white" />
          </div>
        </div>
      ) : sites.length === 0 ? (
        <div className="bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#e6f7fa] text-[#008fa6] border border-[#bfeaf2] flex items-center justify-center mx-auto">
            <MapPin className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#0f2a33]">
            Belum Ada Lokasi Penempatan
          </h2>
          <p className="text-xs text-[#567079] max-w-md mx-auto">
            Tambahkan minimal satu lokasi penempatan beserta titik GPS dan
            radius geofencing agar karyawan dapat melakukan absensi.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-bold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            Tambah Lokasi Pertama
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Column: Site List, Quick Controls & Geofencing Policy */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-4 sm:p-5 space-y-4 animate-admin-up">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#0f2a33]">
                    Daftar Lokasi Site ({sites.length})
                  </h2>
                  <p className="text-[11px] text-[#567079]">
                    Klik lokasi untuk melihat peta &amp; pengaturan radius
                  </p>
                </div>
                {sites.length > 1 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#008fa6] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari lokasi..."
                      className="pl-8 pr-3 py-1.5 rounded-full bg-white/80 border border-[#bfeaf2] text-xs text-[#0f2a33] placeholder:text-[#567079]/65 focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 w-36 sm:w-40"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {filteredSites.map((s) => {
                  const isSelected = selectedSite?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedSiteId(s.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedSiteId(s.id);
                        }
                      }}
                      className={`rounded-2xl p-4 border transition-all duration-200 cursor-pointer space-y-3 ${
                        isSelected
                          ? "bg-[#f2fbfd] border-[#009cb3] ring-2 ring-[#009cb3]/20 shadow-xs"
                          : "bg-[#f4fafc] hover:bg-[#eaf6f9] border-[#dceff4]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? "bg-[#007c92] text-white shadow-xs"
                                : "bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2]"
                            }`}
                          >
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="text-sm font-extrabold text-[#0f2a33] truncate">
                                {s.name}
                              </h3>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  s.isActive
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                              >
                                {s.isActive ? "Aktif" : "Nonaktif"}
                              </span>
                            </div>
                            <p className="text-[11px] font-semibold text-[#007c92] flex items-center gap-1 mt-0.5 truncate">
                              <Building2 className="w-3 h-3 shrink-0" />
                              {s.clientName}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(s);
                          }}
                          title="Edit lengkap lokasi"
                          className="p-2 rounded-xl bg-white/90 hover:bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2] transition shrink-0"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-xs text-[#567079] leading-relaxed">
                        {s.address}
                      </p>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-xl bg-[#f3fafc] border border-[#bfeaf2]/70 px-2.5 py-2">
                          <p className="text-[10px] text-[#567079]">Radius</p>
                          <p className="font-extrabold text-[#007c92] tabular-nums">
                            {s.radiusMeters} m
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#f3fafc] border border-[#bfeaf2]/70 px-2.5 py-2">
                          <p className="text-[10px] text-[#567079]">Karyawan</p>
                          <p className="font-extrabold text-[#0f2a33] flex items-center gap-1 tabular-nums">
                            <Users className="w-3 h-3 text-[#008fa6]" />
                            {s._count.users}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#f3fafc] border border-[#bfeaf2]/70 px-2.5 py-2">
                          <p className="text-[10px] text-[#567079]">Log Absen</p>
                          <p className="font-extrabold text-[#0f2a33] tabular-nums">
                            {s._count.attendances ?? 0}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Geofencing Controls Card */}
            {selectedSite && (
              <div
                style={{ animationDelay: "100ms" }}
                className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-[#0f2a33]">
                      Kontrol Cepat Radius &amp; Status
                    </h3>
                    <p className="text-[11px] text-[#567079]">
                      Atur batas jarak absen {selectedSite.name}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={quickSaving}
                    onClick={() => handleToggleActive(selectedSite)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                      selectedSite.isActive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    {selectedSite.isActive ? "Aktif" : "Nonaktif"}
                  </button>
                </div>

                {quickToast && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {quickToast}
                  </div>
                )}

                <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-[#0f2a33]">
                      Batas Radius Absensi
                    </span>
                    <span className="text-xs font-extrabold font-mono text-[#007c92] bg-[#e6f7fa] border border-[#bfeaf2] px-3 py-1 rounded-full">
                      {draftRadius} meter
                    </span>
                  </div>

                  <input
                    type="range"
                    min={25}
                    max={1000}
                    step={5}
                    value={draftRadius}
                    onChange={(e) => setDraftRadius(Number(e.target.value))}
                    className="w-full accent-[#008fa6] cursor-pointer"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {RADIUS_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setDraftRadius(preset)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                            draftRadius === preset
                              ? "bg-[#007c92] text-white border-[#007c92]"
                              : "bg-white/80 text-[#567079] border-[#bfeaf2] hover:bg-[#e6f7fa] hover:text-[#006b7f]"
                          }`}
                        >
                          {preset}m
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={
                        quickSaving || draftRadius === selectedSite.radiusMeters
                      }
                      onClick={handleQuickRadiusSave}
                      className="px-4 py-2 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-bold shadow-xs transition disabled:opacity-45"
                    >
                      {quickSaving ? "Menyimpan..." : "Terapkan"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Policy & Geofence Explanation Card */}
            <div
              style={{ animationDelay: "160ms" }}
              className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 space-y-3 flex-1 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0f2a33]">
                      Aturan Validasi Geofencing
                    </h3>
                    <p className="text-[11px] text-[#567079]">
                      Cara sistem memverifikasi lokasi saat karyawan absen
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs text-[#567079]">
                  <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-3 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <span className="font-bold text-[#0f2a33]">
                        Front Office, Cleaning Service &amp; Security:
                      </span>{" "}
                      Wajib berada di dalam jarak &le; batas radius lokasi site
                      menggunakan perhitungan GPS Haversine.
                    </p>
                  </div>
                  <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-3 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-[#008fa6] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <span className="font-bold text-[#0f2a33]">
                        Driver (Dinas Luar):
                      </span>{" "}
                      Dapat melakukan absensi di luar radius kantor dengan mode{" "}
                      <span className="font-semibold text-[#007c92]">
                        Absen Dinas
                      </span>{" "}
                      dan wajib menyertakan keterangan tugas serta lokasi GPS.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Map & Position Breakdown */}
          {selectedSite && (
            <div className="lg:col-span-7 flex flex-col gap-5">
              {/* Interactive Map Card */}
              <div
                style={{ animationDelay: "90ms" }}
                className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl overflow-hidden flex flex-col"
              >
                <div className="px-5 py-4 border-b border-[#e4f2f6] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#007c92] text-white flex items-center justify-center shrink-0">
                      <Compass className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-extrabold text-[#0f2a33] truncate">
                        Pratinjau Peta &bull; {selectedSite.name}
                      </h2>
                      <p className="text-[11px] text-[#567079] font-mono truncate">
                        {selectedSite.latitude}, {selectedSite.longitude}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyCoords(selectedSite)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/85 hover:bg-white border border-[#bfeaf2] text-[11px] font-bold text-[#006b7f] transition"
                    >
                      {copiedId === selectedSite.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Salin Koordinat
                        </>
                      )}
                    </button>

                    <a
                      href={`https://www.google.com/maps?q=${selectedSite.latitude},${selectedSite.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-[11px] font-bold transition"
                    >
                      <Navigation className="w-3 h-3" />
                      Google Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {/* Embedded Map Preview */}
                <div className="relative h-80 sm:h-[380px] w-full bg-[#dff2f7]">
                  <iframe
                    title={`Peta ${selectedSite.name}`}
                    src={`https://maps.google.com/maps?q=${selectedSite.latitude},${selectedSite.longitude}&z=17&output=embed`}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>

                {/* Clean Map Footer Bar */}
                <div className="px-5 py-3 bg-[#f6fbfc] border-t border-[#e4f2f6] flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0b2830] text-white text-xs font-bold shadow-xs">
                    <Radar className="w-3.5 h-3.5 text-[#67e8f9]" />
                    Radius Geofencing: {selectedSite.radiusMeters} meter
                  </div>

                  <button
                    type="button"
                    onClick={() => openEdit(selectedSite)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#e6f7fa] text-[#006b7f] text-xs font-extrabold border border-[#bfeaf2] shadow-2xs transition"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Ubah Titik GPS
                  </button>
                </div>
              </div>

              {/* Employee Placement by Position at Selected Site */}
              <div
                style={{ animationDelay: "180ms" }}
                className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 space-y-4 flex-1 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-[#0f2a33]">
                        Distribusi Karyawan di {selectedSite.name}
                      </h3>
                      <p className="text-xs text-[#567079]">
                        Ringkasan personel aktif berdasarkan jabatan dan aturan
                        radius
                      </p>
                    </div>
                    <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                      {selectedSite._count.users} Personel
                    </span>
                  </div>

                  {!selectedSite.positionSummary ||
                  selectedSite.positionSummary.length === 0 ? (
                    <p className="text-xs text-[#567079] py-4 text-center">
                      Belum ada karyawan aktif yang ditempatkan di lokasi ini.
                    </p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3">
                      {selectedSite.positionSummary.map((pos) => (
                        <div
                          key={pos.name}
                          className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-white border border-[#bfeaf2] overflow-hidden shrink-0">
                              <img
                                src={getAvatarImage(pos.name, pos.sampleGender)}
                                alt={pos.name}
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-[#0f2a33] truncate">
                                {pos.name}
                              </p>
                              <span
                                className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  pos.allowOutsideRadius
                                    ? "bg-sky-50 text-sky-700 border-sky-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }`}
                              >
                                {pos.allowOutsideRadius
                                  ? "Bebas Radius (Dinas)"
                                  : "Wajib Dalam Radius"}
                              </span>
                            </div>
                          </div>
                          <span className="text-base font-extrabold text-[#007c92] tabular-nums shrink-0">
                            {pos.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Lokasi Site */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b2830]/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="animate-admin-up bg-white border border-[#d4ecf2] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#0f2a33]">
                  {editing ? "Edit Lokasi Site" : "Tambah Lokasi Site"}
                </h2>
                <p className="text-[11px] text-[#567079]">
                  Pastikan titik koordinat sesuai posisi gedung penempatan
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

            {formError && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {formError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Nama Lokasi / Proyek
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: BBPOM Palembang"
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Nama Instansi / Klien
                </label>
                <input
                  type="text"
                  value={form.clientName}
                  onChange={(e) =>
                    setForm({ ...form, clientName: e.target.value })
                  }
                  placeholder="Contoh: Balai Besar POM di Palembang"
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0f2a33] mb-1">
                  Alamat Lengkap
                </label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  required
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-bold text-[#0f2a33]">Koordinat GPS</span>
                <button
                  type="button"
                  onClick={useCurrentGps}
                  className="text-[#007c92] font-bold flex items-center gap-1 hover:underline"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Ambil Lokasi Saat Ini
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#567079] mb-1">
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
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3 py-2 font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#567079] mb-1">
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
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3 py-2 font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#567079] mb-1">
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
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3 py-2 font-mono text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-[#008fa6]"
                />
                <span className="font-semibold text-[#0f2a33]">
                  Aktifkan lokasi ini untuk absensi karyawan
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan Lokasi"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}