"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  Briefcase,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  Clock,
  Edit2,
  Home,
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
import {
  WFH_DAY_OPTIONS,
  formatWfhDaysLabel,
  parseWfhDays,
} from "@/lib/wfh";
import {
  formatWorkScheduleSummary,
  getDayNameId,
  resolveEffectiveShiftTimes,
  type PositionWorkScheduleRule,
  type WorkScheduleMode,
} from "@/lib/work-schedule";
import AdminHolidaySection from "@/components/AdminHolidaySection";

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
  wfhDays: string | null;
  offDays: string | null;
  description: string | null;
  workSchedules?: PositionWorkScheduleRule[];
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

function subtractMinutesWib(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const total = ((h * 60 + m - mins) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60
  ).padStart(2, "0")}`;
}

export default function AdminShiftAndPositionPage() {
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [holidayRefreshSignal, setHolidayRefreshSignal] = useState(0);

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
    wfhDays: [] as number[],
    offDays: [] as number[],
  });
  const [posError, setPosError] = useState<string | null>(null);
  const [savingPos, setSavingPos] = useState(false);

  // Quick WFH & Holiday scheduler card state
  const [wfhPosId, setWfhPosId] = useState<number | "">("");
  const [wfhSelectedDays, setWfhSelectedDays] = useState<number[]>([]);
  const [offSelectedDays, setOffSelectedDays] = useState<number[]>([]);
  const [savingWfh, setSavingWfh] = useState(false);
  const [wfhToast, setWfhToast] = useState<string | null>(null);

  // Per-position day-specific work schedule (e.g. Jumat pulang lebih cepat 30 menit)
  const [schedPosId, setSchedPosId] = useState<number | "">("");
  const [schedDay, setSchedDay] = useState<number>(5); // Default Jumat
  const [schedMode, setSchedMode] = useState<WorkScheduleMode>("EARLY_OUT");
  const [schedEarlyMinutes, setSchedEarlyMinutes] = useState("30");
  const [schedCustomStart, setSchedCustomStart] = useState("");
  const [schedCustomEnd, setSchedCustomEnd] = useState("15:30");
  const [schedNotes, setSchedNotes] = useState("");
  const [savingSched, setSavingSched] = useState(false);
  const [deletingSched, setDeletingSched] = useState(false);
  const [schedToast, setSchedToast] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Global Push Notification reminder settings
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [checkInMinBefore, setCheckInMinBefore] = useState("30");
  const [checkOutEnabled, setCheckOutEnabled] = useState(true);
  const [checkOutMinBefore, setCheckOutMinBefore] = useState("0");
  const [notifStats, setNotifStats] = useState({
    subscribedUsersCount: 0,
    totalSubscriptions: 0,
  });
  const [vapidStatus, setVapidStatus] = useState<{
    configured: boolean;
    subject: string;
    isLocal: boolean;
  }>({
    configured: true,
    subject: "",
    isLocal: false,
  });
  const [subscribedUsers, setSubscribedUsers] = useState<
    Array<{
      id: number;
      nik: string;
      name: string;
      positionName: string;
      deviceCount: number;
    }>
  >([]);
  const [testPushUserId, setTestPushUserId] = useState<number | "">("");
  const [testPushMsg, setTestPushMsg] = useState("");
  const [sendingTestPush, setSendingTestPush] = useState(false);
  const [testPushToast, setTestPushToast] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [savingNotif, setSavingNotif] = useState(false);
  const [notifToast, setNotifToast] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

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
      const [shRes, posRes, notifRes] = await Promise.all([
        fetch("/api/admin/shifts", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/positions", { cache: "no-store" }).then((r) =>
          r.json()
        ),
        fetch("/api/admin/notifications", { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => ({})),
      ]);
      if (shRes.shifts) setShifts(shRes.shifts);
      if (posRes.positions) {
        const list: PositionRow[] = posRes.positions;
        setPositions(list);
        setWfhPosId((prev) => {
          const validPrev = prev && list.some((p) => p.id === prev);
          if (validPrev) return prev;
          const fo = list.find((p) =>
            p.name.toLowerCase().includes("front office")
          );
          return fo?.id ?? list[0]?.id ?? "";
        });
        setSchedPosId((prev) => {
          const validPrev = prev && list.some((p) => p.id === prev);
          if (validPrev) return prev;
          const cs = list.find((p) =>
            p.name.toLowerCase().includes("cleaning")
          );
          const fo = list.find((p) =>
            p.name.toLowerCase().includes("front office")
          );
          return cs?.id ?? fo?.id ?? list[0]?.id ?? "";
        });
      }
      if (notifRes.setting) {
        setNotifEnabled(Boolean(notifRes.setting.isEnabled));
        setCheckInMinBefore(String(notifRes.setting.checkInMinutesBefore ?? 30));
        setCheckOutEnabled(Boolean(notifRes.setting.checkOutEnabled));
        setCheckOutMinBefore(
          String(notifRes.setting.checkOutMinutesBefore ?? 0)
        );
      }
      if (notifRes.stats) {
        setNotifStats(notifRes.stats);
      }
      if (notifRes.vapidConfigured !== undefined) {
        setVapidStatus({
          configured: Boolean(notifRes.vapidConfigured),
          subject: String(notifRes.vapidSubject ?? ""),
          isLocal: Boolean(notifRes.vapidSubjectIsLocal),
        });
      }
      if (Array.isArray(notifRes.subscribedUsers)) {
        setSubscribedUsers(notifRes.subscribedUsers);
        setTestPushUserId((prev) => {
          if (
            prev &&
            notifRes.subscribedUsers.some((u: { id: number }) => u.id === prev)
          ) {
            return prev;
          }
          return notifRes.subscribedUsers[0]?.id ?? "";
        });
      }
      if (isManual) setHolidayRefreshSignal((v) => v + 1);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  useEffect(() => {
    const target = positions.find((p) => p.id === wfhPosId);
    setWfhSelectedDays(parseWfhDays(target?.wfhDays));
    setOffSelectedDays(parseWfhDays(target?.offDays));
  }, [wfhPosId, positions]);

  useEffect(() => {
    const target = positions.find((p) => p.id === schedPosId);
    const existing = target?.workSchedules?.find(
      (s) => s.dayOfWeek === schedDay
    );
    if (existing) {
      setSchedMode(
        existing.mode === "CUSTOM_TIME" ? "CUSTOM_TIME" : "EARLY_OUT"
      );
      setSchedEarlyMinutes(String(existing.earlyOutMinutes ?? 30));
      setSchedCustomStart(existing.customStartTime ?? "");
      setSchedCustomEnd(existing.customEndTime ?? "");
      setSchedNotes(existing.notes ?? "");
    } else {
      const posLower = (target?.name ?? "").toLowerCase();
      const matchedShift =
        shifts.find((s) =>
          posLower.includes("cleaning")
            ? s.name.toLowerCase().includes("cleaning")
            : posLower.includes("security")
              ? s.name.toLowerCase().includes("security")
              : s.name.toLowerCase().includes("reguler")
        ) ?? shifts[0];
      setSchedMode("EARLY_OUT");
      setSchedEarlyMinutes("30");
      setSchedCustomStart("");
      setSchedCustomEnd(
        matchedShift ? subtractMinutesWib(matchedShift.endTime, 30) : "15:30"
      );
      setSchedNotes("");
    }
  }, [schedPosId, schedDay, positions, shifts]);

  async function saveWorkSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!schedPosId) return;
    setSavingSched(true);
    setSchedToast(null);
    try {
      const payload =
        schedMode === "EARLY_OUT"
          ? {
              dayOfWeek: schedDay,
              mode: "EARLY_OUT",
              earlyOutMinutes: Number(schedEarlyMinutes),
              notes: schedNotes.trim() || null,
            }
          : {
              dayOfWeek: schedDay,
              mode: "CUSTOM_TIME",
              customStartTime: schedCustomStart.trim() || null,
              customEndTime: schedCustomEnd.trim() || null,
              notes: schedNotes.trim() || null,
            };

      const res = await fetch(
        `/api/admin/positions/${schedPosId}/work-schedules`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSchedToast({
          ok: false,
          text: json.error || "Gagal menyimpan aturan jam kerja khusus.",
        });
        return;
      }

      const posName =
        positions.find((p) => p.id === schedPosId)?.name ?? "Jabatan";
      const dayLabel = getDayNameId(schedDay);
      setSchedToast({
        ok: true,
        text: `Jadwal khusus ${posName} hari ${dayLabel} berhasil disimpan.`,
      });
      await loadAll(true);
      setTimeout(() => setSchedToast(null), 3200);
    } finally {
      setSavingSched(false);
    }
  }

  async function deleteWorkSchedule(posId: number, dayOfWeek: number) {
    setDeletingSched(true);
    setSchedToast(null);
    try {
      const res = await fetch(
        `/api/admin/positions/${posId}/work-schedules?dayOfWeek=${dayOfWeek}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSchedToast({
          ok: false,
          text: json.error || "Gagal menghapus aturan jam kerja khusus.",
        });
        return;
      }
      const posName = positions.find((p) => p.id === posId)?.name ?? "Jabatan";
      setSchedToast({
        ok: true,
        text: `Aturan hari ${getDayNameId(dayOfWeek)} untuk ${posName} dihapus.`,
      });
      await loadAll(true);
      setTimeout(() => setSchedToast(null), 3000);
    } finally {
      setDeletingSched(false);
    }
  }

  function toggleDay(dayVal: number, list: number[]): number[] {
    return list.includes(dayVal)
      ? list.filter((d) => d !== dayVal)
      : [...list, dayVal];
  }

  async function saveWfhSchedule() {
    if (!wfhPosId) return;
    setSavingWfh(true);
    setWfhToast(null);
    try {
      const res = await fetch(`/api/admin/positions/${wfhPosId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wfhDays: wfhSelectedDays,
          offDays: offSelectedDays,
        }),
      });
      if (res.ok) {
        const posName =
          positions.find((p) => p.id === wfhPosId)?.name ?? "Jabatan";
        setWfhToast(`Jadwal WFH & Libur untuk ${posName} berhasil disimpan.`);
        await loadAll(true);
        setTimeout(() => setWfhToast(null), 2800);
      }
    } finally {
      setSavingWfh(false);
    }
  }

  async function handleSendTestPush() {
    if (!testPushUserId) return;
    setSendingTestPush(true);
    setTestPushToast(null);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: Number(testPushUserId),
          message: testPushMsg.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        setTestPushToast({
          ok: false,
          text:
            json.error ||
            (Array.isArray(json.errors) && json.errors[0]) ||
            "Gagal mengirim notifikasi uji coba.",
        });
        await loadAll(true);
        return;
      }
      setTestPushToast({
        ok: true,
        text: json.message || "Notifikasi uji coba berhasil dikirim.",
      });
      setTestPushMsg("");
      await loadAll(true);
    } finally {
      setSendingTestPush(false);
    }
  }

  async function saveNotifSetting(e: React.FormEvent) {
    e.preventDefault();
    setSavingNotif(true);
    setNotifToast(null);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEnabled: notifEnabled,
          checkInMinutesBefore: Number(checkInMinBefore),
          checkOutEnabled,
          checkOutMinutesBefore: Number(checkOutMinBefore),
        }),
      });
      const json = await res.json().catch(() => ({}));
      setNotifToast({
        ok: res.ok,
        text:
          json.message ||
          json.error ||
          "Pengaturan notifikasi berhasil disimpan.",
      });
      if (res.ok) {
        setTimeout(() => setNotifToast(null), 3500);
      }
    } finally {
      setSavingNotif(false);
    }
  }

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
                    wfhDays: [],
                    offDays: [],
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

      {/* Section Pengaturan Jadwal WFH & Hari Libur */}
      <section
        style={{ animationDelay: "140ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 lg:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#007c92] text-white flex items-center justify-center shrink-0">
              <Home className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Pengaturan Jadwal WFH &amp; Hari Libur Jabatan
              </h2>
              <p className="text-xs text-[#567079]">
                Atur hari WFH dan hari libur rutin per jabatan (contoh: Front
                Office WFH hari Jumat dan libur hari Sabtu &amp; Minggu)
              </p>
            </div>
          </div>

          {wfhToast && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {wfhToast}
            </span>
          )}
        </div>

        <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 grid lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
              Pilih Jabatan
            </label>
            <select
              value={wfhPosId}
              onChange={(e) =>
                setWfhPosId(e.target.value ? Number(e.target.value) : "")
              }
              className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
            >
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
                Hari Diizinkan WFH (Work From Home)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WFH_DAY_OPTIONS.map((d) => {
                  const active = wfhSelectedDays.includes(d.value);
                  return (
                    <button
                      key={`wfh-${d.value}`}
                      type="button"
                      onClick={() =>
                        setWfhSelectedDays((prev) => toggleDay(d.value, prev))
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        active
                          ? "bg-[#007c92] text-white border-[#007c92] shadow-2xs"
                          : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-[#e6f7fa] hover:text-[#006b7f]"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#0f2a33] mb-1.5">
                Hari Libur Rutin (Otomatis Tidak Perlu Absen)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WFH_DAY_OPTIONS.map((d) => {
                  const active = offSelectedDays.includes(d.value);
                  return (
                    <button
                      key={`off-${d.value}`}
                      type="button"
                      onClick={() =>
                        setOffSelectedDays((prev) => toggleDay(d.value, prev))
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                        active
                          ? "bg-rose-600 text-white border-rose-600 shadow-2xs"
                          : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-rose-50 hover:text-rose-700"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 flex lg:justify-end">
            <button
              type="button"
              disabled={savingWfh || !wfhPosId}
              onClick={saveWfhSchedule}
              className="w-full lg:w-auto px-5 py-2.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-50 whitespace-nowrap"
            >
              {savingWfh ? "Menyimpan..." : "Simpan Jadwal"}
            </button>
          </div>
        </div>
      </section>

      {/* Section Pengaturan Jam Kerja Khusus Hari Tertentu per Jabatan */}
      {(() => {
        const selectedSchedPos = positions.find((p) => p.id === schedPosId);
        const existingDayRule = selectedSchedPos?.workSchedules?.find(
          (s) => s.dayOfWeek === schedDay
        );
        const draftRule: PositionWorkScheduleRule =
          schedMode === "EARLY_OUT"
            ? {
                dayOfWeek: schedDay,
                mode: "EARLY_OUT",
                earlyOutMinutes: Math.max(0, Number(schedEarlyMinutes) || 0),
                customStartTime: null,
                customEndTime: null,
              }
            : {
                dayOfWeek: schedDay,
                mode: "CUSTOM_TIME",
                earlyOutMinutes: null,
                customStartTime: schedCustomStart.trim() || null,
                customEndTime: schedCustomEnd.trim() || null,
              };

        const posLower = (selectedSchedPos?.name ?? "").toLowerCase();
        const relevantShifts = shifts.filter((s) => {
          const sLower = s.name.toLowerCase();
          if (posLower.includes("cleaning")) return sLower.includes("cleaning");
          if (posLower.includes("security")) return sLower.includes("security");
          return sLower.includes("reguler");
        });
        const previewShifts =
          relevantShifts.length > 0 ? relevantShifts : shifts.slice(0, 1);

        const allRulesFlat = positions.flatMap((pos) =>
          (pos.workSchedules ?? []).map((rule) => ({
            positionId: pos.id,
            positionName: pos.name,
            rule,
          }))
        );

        return (
          <section
            style={{ animationDelay: "150ms" }}
            className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 lg:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#007c92] text-white flex items-center justify-center shrink-0">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#0f2a33]">
                    Jam Kerja Khusus Hari Tertentu (per Jabatan)
                  </h2>
                  <p className="text-xs text-[#567079]">
                    Atur pengecualian jam kerja pada hari tertentu (mis.
                    Cleaning Service &amp; Front Office hari Jumat pulang lebih
                    cepat 30 menit tanpa mengubah shift Driver)
                  </p>
                </div>
              </div>

              {schedToast && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${
                    schedToast.ok
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                      : "bg-rose-50 border-rose-200 text-rose-700"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {schedToast.text}
                </span>
              )}
            </div>

            <form
              onSubmit={saveWorkSchedule}
              className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 space-y-4"
            >
              <div className="grid lg:grid-cols-12 gap-4 items-start">
                {/* Pilih Jabatan */}
                <div className="lg:col-span-4 space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#0f2a33]">
                    Pilih Jabatan
                  </label>
                  <select
                    value={schedPosId}
                    onChange={(e) =>
                      setSchedPosId(
                        e.target.value ? Number(e.target.value) : ""
                      )
                    }
                    className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
                  >
                    {positions.map((p) => (
                      <option key={`sched-pos-${p.id}`} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#567079]">
                    {existingDayRule
                      ? `Sedang mengedit aturan aktif hari ${getDayNameId(schedDay)}.`
                      : `Hari ${getDayNameId(schedDay)} belum punya pengecualian (masih ikut shift standar).`}
                  </p>
                </div>

                {/* Pilih Hari */}
                <div className="lg:col-span-8 space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#0f2a33]">
                    Pilih Hari Berlaku
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {WFH_DAY_OPTIONS.map((d) => {
                      const active = schedDay === d.value;
                      const hasRule = Boolean(
                        selectedSchedPos?.workSchedules?.some(
                          (s) => s.dayOfWeek === d.value
                        )
                      );
                      return (
                        <button
                          key={`sched-day-${d.value}`}
                          type="button"
                          onClick={() => setSchedDay(d.value)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                            active
                              ? "bg-[#007c92] text-white border-[#007c92] shadow-2xs"
                              : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-[#e6f7fa] hover:text-[#006b7f]"
                          }`}
                        >
                          {hasRule && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                active ? "bg-amber-300" : "bg-emerald-500"
                              }`}
                            />
                          )}
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pilihan Mode: Pulang Lebih Cepat (Menit) vs Jam Masuk & Pulang Tetap */}
              <div className="grid lg:grid-cols-2 gap-4">
                <div className="bg-white border border-[#dceff4] rounded-2xl p-4 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-extrabold text-[#0f2a33] cursor-pointer">
                    <input
                      type="radio"
                      name="schedMode"
                      checked={schedMode === "EARLY_OUT"}
                      onChange={() => setSchedMode("EARLY_OUT")}
                      className="w-4 h-4 accent-[#007c92]"
                    />
                    Mode 1: Pulang Lebih Cepat (Menit dari Shift)
                  </label>

                  <div className="flex flex-wrap gap-1.5">
                    {[15, 30, 45, 60].map((m) => (
                      <button
                        key={`early-${m}`}
                        type="button"
                        disabled={schedMode !== "EARLY_OUT"}
                        onClick={() => setSchedEarlyMinutes(String(m))}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border transition disabled:opacity-45 ${
                          schedMode === "EARLY_OUT" &&
                          Number(schedEarlyMinutes) === m
                            ? "bg-[#007c92] text-white border-[#007c92]"
                            : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-[#e6f7fa]"
                        }`}
                      >
                        -{m} menit
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <label className="font-semibold text-[#567079] shrink-0">
                      Kustom:
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={480}
                      disabled={schedMode !== "EARLY_OUT"}
                      value={schedEarlyMinutes}
                      onChange={(e) => setSchedEarlyMinutes(e.target.value)}
                      className="w-24 rounded-xl border border-[#bfeaf2] bg-white px-3 py-1.5 font-mono font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 disabled:opacity-50"
                    />
                    <span className="text-[11px] text-[#567079]">
                      menit lebih cepat sebelum jam pulang shift
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-[#dceff4] rounded-2xl p-4 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-extrabold text-[#0f2a33] cursor-pointer">
                    <input
                      type="radio"
                      name="schedMode"
                      checked={schedMode === "CUSTOM_TIME"}
                      onChange={() => setSchedMode("CUSTOM_TIME")}
                      className="w-4 h-4 accent-[#007c92]"
                    />
                    Mode 2: Tentukan Jam Masuk &amp; Pulang Khusus
                  </label>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#567079] mb-1">
                        Jam Masuk Khusus (opsional)
                      </label>
                      <input
                        type="time"
                        disabled={schedMode !== "CUSTOM_TIME"}
                        value={schedCustomStart}
                        onChange={(e) => setSchedCustomStart(e.target.value)}
                        className="w-full rounded-xl border border-[#bfeaf2] bg-white px-3 py-1.5 font-mono font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#567079] mb-1">
                        Jam Pulang Khusus (WIB)
                      </label>
                      <input
                        type="time"
                        disabled={schedMode !== "CUSTOM_TIME"}
                        value={schedCustomEnd}
                        onChange={(e) => setSchedCustomEnd(e.target.value)}
                        className="w-full rounded-xl border border-[#bfeaf2] bg-white px-3 py-1.5 font-mono font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 disabled:opacity-50"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#567079]">
                    Kosongkan Jam Masuk jika hanya jam pulang yang berubah pada
                    hari tersebut.
                  </p>
                </div>
              </div>

              {/* Pratinjau Jam Efektif + Catatan + Tombol Simpan/Hapus */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold text-[#0f2a33]">
                    Pratinjau {getDayNameId(schedDay)}:
                  </span>
                  {previewShifts.map((s) => {
                    const dummyDate = `2026-12-${20 + schedDay}`; // tanggal sesuai hari (0=Min..6=Sab)
                    const resolved = resolveEffectiveShiftTimes(
                      s,
                      [draftRule],
                      dummyDate
                    );
                    if (!resolved) return null;
                    return (
                      <span
                        key={`prev-${s.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#bfeaf2] text-[#0f2a33]"
                      >
                        <strong className="text-[#007c92]">{s.name}:</strong>
                        <span className="font-mono text-[#567079] line-through">
                          {s.startTime}-{s.endTime}
                        </span>
                        <span>&rarr;</span>
                        <span className="font-mono font-extrabold text-emerald-700">
                          {resolved.startTime}-{resolved.endTime} WIB
                        </span>
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {existingDayRule && schedPosId && (
                    <button
                      type="button"
                      disabled={deletingSched || savingSched}
                      onClick={() =>
                        deleteWorkSchedule(Number(schedPosId), schedDay)
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {deletingSched ? "Menghapus..." : "Hapus Aturan Hari Ini"}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingSched || !schedPosId}
                    className="px-5 py-2.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-50 whitespace-nowrap"
                  >
                    {savingSched
                      ? "Menyimpan..."
                      : `Simpan Jadwal ${getDayNameId(schedDay)}`}
                  </button>
                </div>
              </div>

              {allRulesFlat.length > 0 && (
                <div className="pt-3 border-t border-[#dceff4] flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-[#567079]">
                    Aturan Aktif Tersimpan:
                  </span>
                  {allRulesFlat.map(({ positionId, positionName, rule }) => (
                    <button
                      key={`rule-pill-${positionId}-${rule.dayOfWeek}`}
                      type="button"
                      onClick={() => {
                        setSchedPosId(positionId);
                        setSchedDay(rule.dayOfWeek);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        schedPosId === positionId && schedDay === rule.dayOfWeek
                          ? "bg-[#007c92] text-white border-[#007c92]"
                          : "bg-white text-[#0f2a33] border-[#bfeaf2] hover:bg-[#e6f7fa]"
                      }`}
                    >
                      <span>
                        {positionName} &bull; {getDayNameId(rule.dayOfWeek)}:
                      </span>
                      <span className="font-mono">
                        {formatWorkScheduleSummary(rule)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </form>
          </section>
        );
      })()}

      {/* Section Kalender Libur Nasional (Otomatis API) & Libur Khusus BBPOM */}
      <AdminHolidaySection refreshSignal={holidayRefreshSignal} />

      {/* Section Pengaturan Push Notifikasi Global */}
      <section
        style={{ animationDelay: "160ms" }}
        className="animate-admin-up bg-white border border-[#d4ecf2] shadow-xs rounded-3xl p-5 lg:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#007c92] text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0f2a33]">
                Pengaturan Push Notifikasi Pengingat Absensi (Global)
              </h2>
              <p className="text-xs text-[#567079]">
                Atur berapa menit sebelum jam masuk dan pulang notifikasi
                dikirim ke HP karyawan outsourcing
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              title={
                vapidStatus.configured
                  ? `Subject: ${vapidStatus.subject}`
                  : "VAPID key belum diisi di .env server"
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-extrabold ${
                !vapidStatus.configured
                  ? "bg-rose-50 border-rose-200 text-rose-700"
                  : vapidStatus.isLocal
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}
            >
              {!vapidStatus.configured
                ? "VAPID Belum Konfigurasi"
                : vapidStatus.isLocal
                  ? "VAPID Siap (Subject .local!)"
                  : "VAPID Server Siap"}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e6f7fa] border border-[#bfeaf2] text-xs font-extrabold text-[#006b7f]">
              <Users className="w-3.5 h-3.5" />
              {notifStats.subscribedUsersCount} Karyawan Aktif (
              {notifStats.totalSubscriptions} Perangkat)
            </span>
            {notifToast && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${
                  notifToast.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-rose-50 border-rose-200 text-rose-700"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {notifToast.text}
              </span>
            )}
          </div>
        </div>

        <form
          onSubmit={saveNotifSetting}
          className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#dceff4]">
            <label className="flex items-center gap-2.5 text-xs font-extrabold text-[#0f2a33] cursor-pointer">
              <input
                type="checkbox"
                checked={notifEnabled}
                onChange={(e) => setNotifEnabled(e.target.checked)}
                className="w-4 h-4 rounded accent-[#007c92]"
              />
              Aktifkan Pengingat Push Notifikasi Otomatis ke HP Karyawan
            </label>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            {/* Pengingat Absen Masuk */}
            <div className="bg-white border border-[#dceff4] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-[#0f2a33]">
                  Pengingat Absen Masuk
                </p>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Sebelum Jam Masuk
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[15, 30, 45, 60].map((m) => (
                  <button
                    key={`in-${m}`}
                    type="button"
                    onClick={() => setCheckInMinBefore(String(m))}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                      Number(checkInMinBefore) === m
                        ? "bg-[#007c92] text-white border-[#007c92]"
                        : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-[#e6f7fa]"
                    }`}
                  >
                    {m} menit
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label className="font-semibold text-[#567079] shrink-0">
                  Kustom (menit):
                </label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={checkInMinBefore}
                  onChange={(e) => setCheckInMinBefore(e.target.value)}
                  className="w-24 rounded-xl border border-[#bfeaf2] bg-white px-3 py-1.5 font-mono font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25"
                />
                <span className="text-[11px] text-[#567079]">
                  sebelum jam masuk
                </span>
              </div>
            </div>

            {/* Pengingat Absen Pulang */}
            <div className="bg-white border border-[#dceff4] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-extrabold text-[#0f2a33] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkOutEnabled}
                    onChange={(e) => setCheckOutEnabled(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#007c92]"
                  />
                  Pengingat Absen Pulang
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                  Menjelang / Saat Pulang
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[0, 10, 15, 30].map((m) => (
                  <button
                    key={`out-${m}`}
                    type="button"
                    disabled={!checkOutEnabled}
                    onClick={() => setCheckOutMinBefore(String(m))}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border transition disabled:opacity-45 ${
                      Number(checkOutMinBefore) === m
                        ? "bg-[#007c92] text-white border-[#007c92]"
                        : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-[#e6f7fa]"
                    }`}
                  >
                    {m === 0 ? "Tepat jam pulang" : `${m} menit sebelum`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label className="font-semibold text-[#567079] shrink-0">
                  Kustom (menit):
                </label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  disabled={!checkOutEnabled}
                  value={checkOutMinBefore}
                  onChange={(e) => setCheckOutMinBefore(e.target.value)}
                  className="w-24 rounded-xl border border-[#bfeaf2] bg-white px-3 py-1.5 font-mono font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 disabled:opacity-50"
                />
                <span className="text-[11px] text-[#567079]">
                  sebelum jam pulang
                </span>
              </div>
            </div>
          </div>

          {/* Simulasi Waktu Kirim per Shift + Tombol Simpan */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold text-[#0f2a33]">
                Simulasi Jadwal Kirim:
              </span>
              {shifts.map((s) => {
                const inAt = subtractMinutesWib(
                  s.startTime,
                  Math.max(0, Number(checkInMinBefore) || 0)
                );
                const outAt = subtractMinutesWib(
                  s.endTime,
                  Math.max(0, Number(checkOutMinBefore) || 0)
                );
                return (
                  <span
                    key={`sim-${s.id}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#bfeaf2] text-[#0f2a33]"
                  >
                    <strong className="text-[#007c92]">{s.name}:</strong>
                    <span className="font-mono">
                      Masuk {inAt}
                      {checkOutEnabled ? ` • Pulang ${outAt}` : ""}
                    </span>
                  </span>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={savingNotif}
              className="px-5 py-2.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {savingNotif ? "Menyimpan..." : "Simpan Pengaturan Notifikasi"}
            </button>
          </div>
        </form>

        {/* Sub-Panel Uji Coba Kirim ke 1 Akun Tertentu */}
        <div className="bg-[#f4fafc] border border-[#dceff4] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold text-[#0f2a33]">
                Uji Coba Kirim Notifikasi ke 1 Akun
              </h3>
              <p className="text-[11px] text-[#567079]">
                Kirim notifikasi tes langsung ke HP 1 karyawan terpilih untuk
                memastikan server VPS terhubung ke layanan push (akun lain tidak
                akan menerima notifikasi ini)
              </p>
            </div>
          </div>

          {!vapidStatus.configured && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-700">
              VAPID keys belum diatur di <code>.env</code> server. Pastikan{" "}
              <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>,{" "}
              <code>VAPID_PRIVATE_KEY</code>, dan <code>VAPID_SUBJECT</code>{" "}
              sudah terisi di VPS lalu rebuild &amp; restart server.
            </div>
          )}

          {vapidStatus.configured && vapidStatus.isLocal && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-800">
              Peringatan: <code>VAPID_SUBJECT</code> di server masih menggunakan
              domain <code>.local</code> ({vapidStatus.subject}). Ganti dengan
              email/domain asli agar tidak ditolak perangkat iPhone/Apple Push.
            </div>
          )}

          {subscribedUsers.length === 0 ? (
            <p className="text-[11px] text-[#567079] bg-white border border-[#dceff4] rounded-xl px-3.5 py-2.5">
              Belum ada karyawan yang mengaktifkan push notifikasi di{" "}
              <strong>/m/profil</strong> pada server ini.
            </p>
          ) : (
            <div className="grid md:grid-cols-12 gap-2.5 items-end">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-bold text-[#0f2a33] mb-1">
                  Pilih 1 Akun Penerima
                </label>
                <select
                  value={testPushUserId}
                  onChange={(e) =>
                    setTestPushUserId(
                      e.target.value ? Number(e.target.value) : ""
                    )
                  }
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-xs font-bold text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25"
                >
                  {subscribedUsers.map((u) => (
                    <option key={`test-push-${u.id}`} value={u.id}>
                      {u.name} ({u.positionName} &bull; {u.deviceCount} HP)
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-5">
                <label className="block text-[11px] font-bold text-[#0f2a33] mb-1">
                  Pesan Uji Coba (opsional)
                </label>
                <input
                  type="text"
                  value={testPushMsg}
                  onChange={(e) => setTestPushMsg(e.target.value)}
                  placeholder="Kosongkan untuk pesan standar Kito Hadir"
                  className="w-full rounded-2xl border border-[#bfeaf2] bg-white px-3.5 py-2 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25"
                />
              </div>

              <div className="md:col-span-3">
                <button
                  type="button"
                  disabled={
                    sendingTestPush || !testPushUserId || !vapidStatus.configured
                  }
                  onClick={handleSendTestPush}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold shadow-xs transition disabled:opacity-55"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  {sendingTestPush ? "Mengirim..." : "Kirim Uji Notifikasi"}
                </button>
              </div>
            </div>
          )}

          {testPushToast && (
            <div
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                testPushToast.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {testPushToast.text}
            </div>
          )}
        </div>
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
                wfhDays: [],
                offDays: [],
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
                  Jadwal WFH
                </th>
                <th className="text-center px-4 py-3.5 font-bold">
                  Hari Libur
                </th>
                <th className="text-center px-4 py-3.5 font-bold">
                  Jam Khusus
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
                  <td colSpan={8} className="p-8 text-center text-[#567079]">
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
                    <td className="px-4 py-3.5 text-center">
                      {parseWfhDays(p.wfhDays).length > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                          <Home className="w-3 h-3" />
                          {formatWfhDaysLabel(p.wfhDays)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#567079]">
                          Tidak Ada
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {parseWfhDays(p.offDays).length > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                          <CalendarOff className="w-3 h-3" />
                          {formatWfhDaysLabel(p.offDays)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#567079]">
                          Ikut Shift
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {p.workSchedules && p.workSchedules.length > 0 ? (
                        <div className="flex flex-wrap justify-center gap-1">
                          {p.workSchedules.map((ws) => (
                            <span
                              key={`tbl-ws-${p.id}-${ws.dayOfWeek}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap"
                            >
                              {getDayNameId(ws.dayOfWeek)}:{" "}
                              {formatWorkScheduleSummary(ws)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#567079]">
                          Ikut Shift
                        </span>
                      )}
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
                              wfhDays: parseWfhDays(p.wfhDays),
                              offDays: parseWfhDays(p.offDays),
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

            <div>
              <label className="block font-bold text-[#0f2a33] mb-1.5">
                Jadwal Hari WFH yang Diizinkan
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WFH_DAY_OPTIONS.map((d) => {
                  const active = posForm.wfhDays.includes(d.value);
                  return (
                    <button
                      key={`modal-wfh-${d.value}`}
                      type="button"
                      onClick={() =>
                        setPosForm((prev) => ({
                          ...prev,
                          wfhDays: toggleDay(d.value, prev.wfhDays),
                        }))
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        active
                          ? "bg-[#007c92] text-white border-[#007c92]"
                          : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-[#e6f7fa]"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#0f2a33] mb-1.5">
                Hari Libur Rutin (Tidak Perlu Absen)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WFH_DAY_OPTIONS.map((d) => {
                  const active = posForm.offDays.includes(d.value);
                  return (
                    <button
                      key={`modal-off-${d.value}`}
                      type="button"
                      onClick={() =>
                        setPosForm((prev) => ({
                          ...prev,
                          offDays: toggleDay(d.value, prev.offDays),
                        }))
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        active
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-white text-[#567079] border-[#bfeaf2] hover:bg-rose-50"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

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