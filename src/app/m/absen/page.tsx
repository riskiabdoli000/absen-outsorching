"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CalendarOff,
  Camera,
  CheckCircle2,
  FileText,
  HeartPulse,
  Home,
  Info,
  LocateFixed,
  MapPin,
  Moon,
  RefreshCw,
  Send,
  Sun,
  Upload,
} from "lucide-react";
import { calculateDistanceMeters } from "@/lib/geo";
import { formatTimeWib } from "@/lib/time";
import { getClientDevicePayload } from "@/lib/device";
import EmployeeLogbookCard, {
  type LogbookRecord,
} from "@/components/EmployeeLogbookCard";

interface ShiftOption {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  isCustomSchedule?: boolean;
  ruleSummary?: string | null;
}

interface DashboardState {
  user: {
    name: string;
    nik: string;
    position: { name: string; allowOutsideRadius: boolean } | null;
    site: {
      id: number;
      name: string;
      address?: string;
      latitude: number;
      longitude: number;
      radiusMeters: number;
    } | null;
    shift: ShiftOption | null;
  };
  availableShifts?: ShiftOption[];
  effectiveShift?: ShiftOption | null;
  defaultEffectiveShift?: ShiftOption | null;
  yesterdayCompletedOvernight?: {
    dateStr: string;
    shiftName: string;
    checkInTimeLabel: string;
    checkOutTimeLabel: string;
  } | null;
  isWfhAllowedToday?: boolean;
  wfhScheduleLabel?: string;
  isHolidayToday?: boolean;
  holidayReason?: string | null;
  offDaysLabel?: string;
  todayDayName?: string;
  activeAttendance: {
    id: number;
    checkInTime: string | null;
    checkOutTime: string | null;
    status: string;
    isWfh?: boolean;
    allowOutsideCheckOut?: boolean;
    dinasStage?: string;
    midCheckOutTime?: string | null;
    dinasCheckInTime?: string | null;
    dinasCheckInNotes?: string | null;
    shift?: ShiftOption | null;
    logbook?: LogbookRecord | null;
  } | null;
}

export default function MobileAbsenPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sensorsStartedRef = useRef(false);

  const [info, setInfo] = useState<DashboardState | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(null);
  const [addressLoading, setAddressLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(true);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  const [notes, setNotes] = useState("");
  const [isDinasLuar, setIsDinasLuar] = useState(false);
  const [dinasFollowUpMode, setDinasFollowUpMode] = useState(false);
  const [workMode, setWorkMode] = useState<"WFO" | "WFH">("WFO");
  const [attendanceTab, setAttendanceTab] = useState<
    "ATTENDANCE" | "LEAVE" | "LIBUR"
  >("ATTENDANCE");
  const [leaveSubType, setLeaveSubType] = useState<"IZIN" | "SAKIT">("IZIN");
  const [selectedShiftId, setSelectedShiftId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Browser tidak mendukung kamera langsung. Gunakan tombol unggah foto di bawah."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        "Izin kamera ditolak atau tidak tersedia. Pastikan kamera diizinkan atau ambil foto melalui tombol kamera perangkat."
      );
    }
  }, []);

  const fetchAddress = useCallback(async (lat: number, lng: number) => {
    setAddressLoading(true);
    try {
      const res = await fetch(
        `/api/employee/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
      );
      const json = await res.json();
      if (json.address) {
        setResolvedAddress(json.address);
      }
    } catch {
      // Fallback ditangani saat watermark
    } finally {
      setAddressLoading(false);
    }
  }, []);

  const fetchLocation = useCallback(() => {
    setGpsLoading(true);
    setGpsError(null);
    setResolvedAddress(null);
    if (!navigator.geolocation) {
      setGpsError("Perangkat tidak mendukung GPS.");
      setGpsLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setGpsLoading(false);
        fetchAddress(lat, lng);
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? "Izin lokasi (GPS) ditolak. Aktifkan izin lokasi di browser Anda."
            : "Gagal mengambil koordinat GPS. Pastikan GPS aktif."
        );
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, [fetchAddress]);

  useEffect(() => {
    fetch("/api/employee/dashboard")
      .then((res) => res.json())
      .then((json) => {
        let skipSensors = false;
        if (!json.error) {
          setInfo(json);
          const shifts: ShiftOption[] = json.availableShifts || [];
          if (shifts.length > 0) {
            const wibHour = Number(
              new Date().toLocaleTimeString("en-US", {
                timeZone: "Asia/Jakarta",
                hour: "2-digit",
                hour12: false,
              })
            );
            const preferNight = wibHour >= 16 || wibHour < 5;
            const matched =
              shifts.find((s) => s.isOvernight === preferNight) ||
              shifts.find((s) => s.id === json.user?.shift?.id) ||
              shifts[0];
            setSelectedShiftId(matched.id);
          }
          const att = json.activeAttendance;
          const pendingCheckOut = Boolean(att?.checkInTime && !att?.checkOutTime);
          const alreadyDone = Boolean(att?.checkInTime && att?.checkOutTime);
          const onLeave =
            att && ["IZIN", "SAKIT", "CUTI", "LIBUR"].includes(att.status);
          const needsLogbookFirst = pendingCheckOut && !att?.logbook;
          if (pendingCheckOut && att?.isWfh) {
            setWorkMode("WFH");
          }
          if (
            (json.isHolidayToday && !pendingCheckOut) ||
            alreadyDone ||
            onLeave ||
            needsLogbookFirst
          ) {
            skipSensors = true;
          }
        }
        if (!skipSensors) {
          sensorsStartedRef.current = true;
          fetchLocation();
          startCamera();
        } else {
          setGpsLoading(false);
        }
      })
      .finally(() => setLoadingInfo(false));

    return () => {
      stopCamera();
    };
  }, [fetchLocation, startCamera, stopCamera]);

  // Nyalakan GPS & kamera otomatis segera setelah logbook diisi sebelum Absen Pulang
  useEffect(() => {
    if (loadingInfo || sensorsStartedRef.current) return;
    const att = info?.activeAttendance;
    const pendingCheckOut = Boolean(att?.checkInTime && !att?.checkOutTime);
    if (pendingCheckOut && !dinasFollowUpMode && Boolean(att?.logbook)) {
      sensorsStartedRef.current = true;
      fetchLocation();
      startCamera();
    }
  }, [
    loadingInfo,
    info?.activeAttendance,
    dinasFollowUpMode,
    fetchLocation,
    startCamera,
  ]);

  function wrapCanvasLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function applyLocationWatermark(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) {
    const paddingX = Math.max(12, Math.round(width * 0.025));
    const baseFont = Math.max(12, Math.round(width * 0.023));
    const smallFont = Math.max(11, Math.round(width * 0.02));
    const lineHeight = Math.round(smallFont * 1.38);

    const nowText = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });

    const empName = info?.user.name || "Karyawan";
    const empPos = info?.user.position?.name || "Outsourcing";
    const coordText = coords
      ? `Koordinat: ${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`
      : "Koordinat: GPS belum tersedia";

    const fallbackSiteAddr =
      info?.user.site &&
      coords &&
      calculateDistanceMeters(
        coords.lat,
        coords.lng,
        info.user.site.latitude,
        info.user.site.longitude
      ) <= info.user.site.radiusMeters
        ? `${info.user.site.name}${info.user.site.address ? `, ${info.user.site.address}` : ""}`
        : null;

    const fullAddress =
      resolvedAddress ||
      fallbackSiteAddr ||
      "Alamat otomatis tidak terjangkau (lihat titik koordinat)";

    ctx.font = `500 ${smallFont}px sans-serif`;
    const addressLines = wrapCanvasLines(
      ctx,
      `Lokasi: ${fullAddress}`,
      width - paddingX * 2
    ).slice(0, 3);

    const boxHeight =
      16 + // top/bottom inner padding
      Math.round(baseFont * 1.4) + // line 1 (name + position)
      lineHeight + // line 2 (date + coords)
      addressLines.length * lineHeight +
      6;

    ctx.fillStyle = "rgba(11, 40, 48, 0.82)";
    ctx.fillRect(0, height - boxHeight, width, boxHeight);

    // Accent strip di atas bar watermark
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(0, height - boxHeight, width, 3);

    let y = height - boxHeight + 18 + Math.round(baseFont * 0.4);

    ctx.fillStyle = "#67e8f9";
    ctx.font = `bold ${baseFont}px sans-serif`;
    ctx.fillText(`${empName} • ${empPos}`, paddingX, y);
    y += Math.round(baseFont * 1.38);

    ctx.fillStyle = "#ffffff";
    ctx.font = `600 ${smallFont}px sans-serif`;
    ctx.fillText(`${nowText} WIB | ${coordText}`, paddingX, y);
    y += lineHeight;

    ctx.fillStyle = "#e2e8f0";
    ctx.font = `500 ${smallFont}px sans-serif`;
    for (const line of addressLines) {
      ctx.fillText(line, paddingX, y);
      y += lineHeight;
    }
  }

  function captureSelfie() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Mirror selfie horizontally agar natural
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, width, height);
    ctx.restore();

    applyLocationWatermark(ctx, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setPhotoDataUrl(dataUrl);
    stopCamera();
  }

  function handleRetake() {
    setPhotoDataUrl(null);
    startCamera();
  }

  function handleFallbackFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) {
          setPhotoDataUrl(reader.result as string);
          stopCamera();
          return;
        }
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        applyLocationWatermark(ctx, width, height);
        setPhotoDataUrl(canvas.toDataURL("image/jpeg", 0.85));
        stopCamera();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  if (loadingInfo) {
    return (
      <div className="p-5 space-y-4 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200" />
        <div className="h-72 rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const site = info?.user.site;
  const activeAtt = info?.activeAttendance;
  const dinasStage = activeAtt?.dinasStage ?? "NONE";
  const isDinasLanjutanActive = dinasStage === "ACTIVE";
  const adminAllowedOutsideCheckOut = Boolean(activeAtt?.allowOutsideCheckOut);
  const isLeave =
    activeAtt && ["IZIN", "SAKIT", "CUTI", "LIBUR"].includes(activeAtt.status);
  const isCheckOut = Boolean(activeAtt?.checkInTime && !activeAtt?.checkOutTime);
  const isDoneToday = Boolean(activeAtt?.checkInTime && activeAtt?.checkOutTime);
  const canStartDinasFollowUp = Boolean(
    isDoneToday &&
      dinasStage === "NONE" &&
      (activeAtt?.status === "HADIR" || activeAtt?.status === "TERLAMBAT")
  );
  const isHolidayBlocked = Boolean(
    info?.isHolidayToday &&
      !isCheckOut &&
      !isLeave &&
      !isDoneToday &&
      !dinasFollowUpMode
  );

  const isSecurityUser = (info?.user.position?.name ?? "")
    .toLowerCase()
    .includes("security");

  const distance =
    coords && site
      ? calculateDistanceMeters(
          coords.lat,
          coords.lng,
          site.latitude,
          site.longitude
        )
      : null;

  const isInsideRadius =
    distance !== null && site ? distance <= site.radiusMeters : false;
  const allowOutside = info?.user.position?.allowOutsideRadius ?? false;
  const isLeaveMode = !isCheckOut && !dinasFollowUpMode && attendanceTab === "LEAVE";
  const isLiburMode =
    !isCheckOut && !dinasFollowUpMode && isSecurityUser && attendanceTab === "LIBUR";
  const isNoSelfieMode = isLeaveMode || isLiburMode;
  const canChooseWfh = Boolean(
    !isNoSelfieMode &&
      !dinasFollowUpMode &&
      !isDinasLanjutanActive &&
      (info?.isWfhAllowedToday || (isCheckOut && activeAtt?.isWfh))
  );
  const wfhMode = canChooseWfh && workMode === "WFH";
  const canBypassOutRadius =
    isCheckOut && (isDinasLanjutanActive || adminAllowedOutsideCheckOut);
  const radiusBlocked =
    !isNoSelfieMode &&
    !dinasFollowUpMode &&
    distance !== null &&
    !isInsideRadius &&
    !allowOutside &&
    !wfhMode &&
    !canBypassOutRadius;
  const dinasMode =
    !isNoSelfieMode &&
    (dinasFollowUpMode ||
      (allowOutside && (isDinasLuar || (distance !== null && !isInsideRadius))));
  const trimmedNotesLength = notes.trim().length;
  const leaveNotesInvalid = isLeaveMode && trimmedNotesLength < 20;
  const notesMissing = dinasMode && trimmedNotesLength === 0;
  const logbookMissing = Boolean(
    isCheckOut && !dinasFollowUpMode && !activeAtt?.logbook
  );

  function startDinasFollowUp() {
    setPhotoDataUrl(null);
    setNotes("");
    setSubmitResult(null);
    setDinasFollowUpMode(true);
    fetchLocation();
    startCamera();
  }

  function cancelDinasFollowUp() {
    setDinasFollowUpMode(false);
    setPhotoDataUrl(null);
    setNotes("");
    setSubmitResult(null);
    stopCamera();
  }

  function handleTabSwitch(tab: "ATTENDANCE" | "LEAVE" | "LIBUR") {
    if (tab === attendanceTab) return;
    setAttendanceTab(tab);
    setSubmitResult(null);
    if (tab === "LEAVE" || tab === "LIBUR") {
      stopCamera();
    } else {
      startCamera();
    }
  }

  async function handleSubmit() {
    if (!coords) return;
    if (isLeaveMode) {
      if (trimmedNotesLength < 20) return;
    } else if (!isLiburMode && (!photoDataUrl || notesMissing)) {
      return;
    }

    setSubmitting(true);
    setSubmitResult(null);

    try {
      const device = await getClientDevicePayload();
      const payload = isLiburMode
        ? {
            type: "LIBUR",
            latitude: coords.lat,
            longitude: coords.lng,
            notes,
            device,
          }
        : isLeaveMode
          ? {
              type: "LEAVE",
              leaveStatus: leaveSubType,
              latitude: coords.lat,
              longitude: coords.lng,
              notes,
              shiftId: selectedShiftId,
              device,
            }
          : dinasFollowUpMode
            ? {
                type: "DINAS_CHECK_IN",
                latitude: coords.lat,
                longitude: coords.lng,
                photoDataUrl,
                notes,
                device,
              }
            : {
                type: isCheckOut ? "CHECK_OUT" : "CHECK_IN",
                latitude: coords.lat,
                longitude: coords.lng,
                photoDataUrl,
                notes,
                isDinasLuar: dinasMode,
                isWfh: wfhMode,
                shiftId: !isCheckOut ? selectedShiftId : undefined,
                device,
              };

      const res = await fetch("/api/employee/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitResult({
          ok: false,
          message: data.error || "Gagal mengirim absensi.",
        });
      } else {
        const warningSuffix = data.isDeviceMismatch
          ? " (Catatan: Terdeteksi memakai perangkat berbeda dari HP terdaftar)"
          : "";
        setSubmitResult({
          ok: true,
          message: (data.message || "Absensi berhasil!") + warningSuffix,
        });
        setTimeout(() => {
          router.push("/m");
          router.refresh();
        }, 1200);
      }
    } catch {
      setSubmitResult({
        ok: false,
        message: "Koneksi gagal. Coba lagi.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const availableShifts = info?.availableShifts ?? [];
  const chosenShift =
    availableShifts.find((s) => s.id === selectedShiftId) ??
    info?.defaultEffectiveShift ??
    info?.user.shift;
  const activeShiftDisplay = isCheckOut
    ? info?.effectiveShift ?? activeAtt?.shift ?? info?.user.shift
    : chosenShift;

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold text-[#0f2a33]">
            {dinasFollowUpMode
              ? "Absen Masuk Dinas"
              : logbookMissing
                ? "Isi Logbook Harian"
                : isCheckOut
                  ? isDinasLanjutanActive
                    ? "Absen Pulang (Akhir Dinas)"
                    : "Absen Pulang"
                  : "Absen Masuk"}
          </h1>
          <p className="text-xs text-[#567079] leading-snug mt-0.5">
            {dinasFollowUpMode
              ? "Bebas radius kantor • Jam masuk awal tetap terjaga"
              : logbookMissing
                ? "Lengkapi logbook terlebih dahulu agar Absen Pulang muncul"
                : activeShiftDisplay
                  ? `${activeShiftDisplay.name} (${activeShiftDisplay.startTime} - ${activeShiftDisplay.endTime})`
                  : "Pastikan lokasi & selfie jelas"}
          </p>
          {activeShiftDisplay?.isCustomSchedule &&
            activeShiftDisplay.ruleSummary &&
            !dinasFollowUpMode && (
              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                {activeShiftDisplay.ruleSummary}
              </span>
            )}
        </div>
        {dinasFollowUpMode ? (
          <button
            type="button"
            onClick={cancelDinasFollowUp}
            className="shrink-0 whitespace-nowrap text-[11px] font-bold bg-white text-[#567079] hover:text-[#0f2a33] border border-slate-200 px-3 py-1.5 rounded-full"
          >
            Batal
          </button>
        ) : (
          isCheckOut &&
          activeAtt?.checkInTime && (
            <span className="shrink-0 whitespace-nowrap inline-flex items-center text-[11px] font-bold bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2] px-3 py-1 rounded-full font-mono mt-0.5">
              Masuk: {formatTimeWib(activeAtt.checkInTime)}
            </span>
          )
        )}
      </div>

      {isLeave ? (
        <div
          className={`border rounded-2xl p-5 text-center text-sm font-medium ${
            activeAtt?.status === "LIBUR"
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : "bg-sky-50 border-sky-200 text-sky-900"
          }`}
        >
          {activeAtt?.status === "LIBUR" ? (
            <>
              Anda tercatat sedang <strong>LIBUR</strong> hari ini. Selamat
              beristirahat!
            </>
          ) : (
            <>
              Anda tercatat sedang <strong>{activeAtt?.status}</strong> hari ini.
            </>
          )}
        </div>
      ) : isDoneToday && !dinasFollowUpMode ? (
        <div className="space-y-3">
          <div className="bg-[#e6f7fa] border border-[#bfeaf2] rounded-2xl p-5 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-[#009cb3] mx-auto" />
            <p className="text-sm font-bold text-[#0f2a33]">
              Absen Masuk &amp; Pulang Hari Ini Sudah Selesai
            </p>
            <p className="text-xs text-[#007c92]">
              Masuk: {formatTimeWib(activeAtt?.checkInTime)} &bull; Pulang:{" "}
              {formatTimeWib(activeAtt?.checkOutTime)}
            </p>
            {dinasStage === "COMPLETED" && (
              <div className="pt-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#006b7f] border border-[#bfeaf2] text-[10px] font-bold">
                  Termasuk Dinas Lanjutan (Keluar{" "}
                  {formatTimeWib(activeAtt?.midCheckOutTime)} &bull; Masuk Dinas{" "}
                  {formatTimeWib(activeAtt?.dinasCheckInTime)})
                </span>
              </div>
            )}
          </div>

          {canStartDinasFollowUp && (
            <div className="glass-card rounded-3xl p-4 space-y-3 border border-amber-200/80 bg-amber-50/50">
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-[#0f2a33]">
                  <p className="font-extrabold">Ada Tugas Dinas Setelah Pulang?</p>
                  <p className="text-[11px] text-[#567079] leading-relaxed">
                    Jika Anda baru saja absen pulang sementara dari kantor untuk
                    melanjutkan <strong>tugas dinas luar</strong>, Anda dapat
                    melakukan <strong>Absen Masuk Dinas</strong> (1 kali hari
                    ini). Jam masuk pertama tetap terjaga dan nanti bisa absen
                    pulang dari lokasi dinas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={startDinasFollowUp}
                className="w-full py-3 rounded-full bg-[#0a5e70] hover:bg-[#074857] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition"
              >
                <Camera className="w-4 h-4" />
                Lanjut Absen Masuk Dinas
              </button>
            </div>
          )}
        </div>
      ) : isHolidayBlocked ? (
        <div className="glass-card rounded-3xl p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#007c92] to-[#20c5d8] text-white flex items-center justify-center mx-auto shadow-lg shadow-[#007c92]/25">
            <CalendarOff className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e6f7fa] border border-[#bfeaf2] text-[11px] font-extrabold text-[#006b7f]">
              {info?.holidayReason || `Hari ${info?.todayDayName || "Libur"}`}
            </span>
            <h2 className="text-lg font-extrabold text-[#0f2a33]">
              Hari Ini Hari Libur
            </h2>
            <p className="text-xs text-[#567079] leading-relaxed">
              Untuk jabatan{" "}
              <strong className="text-[#0f2a33]">
                {info?.user.position?.name || "Anda"}
              </strong>
              , setiap hari{" "}
              <strong className="text-[#007c92]">
                {info?.offDaysLabel || "Sabtu, Minggu"}
              </strong>{" "}
              adalah hari libur rutin sehingga{" "}
              <strong>tidak perlu melakukan absensi</strong>.
            </p>
          </div>

          <div className="glass-tile rounded-2xl p-3.5 text-left text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#567079]">Jabatan</span>
              <span className="font-bold text-[#0f2a33]">
                {info?.user.position?.name || "-"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#567079]">Jadwal Libur Rutin</span>
              <span className="font-bold text-[#007c92]">
                {info?.offDaysLabel || "-"}
              </span>
            </div>
            {info?.user.shift && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#567079]">Jam Kerja (Hari Masuk)</span>
                <span className="font-mono font-bold text-[#0f2a33]">
                  {info.user.shift.startTime} - {info.user.shift.endTime} WIB
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Link
              href="/m/riwayat"
              className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl glass-tile text-xs font-bold text-[#006b7f] hover:bg-white/80 transition"
            >
              <CalendarDays className="w-4 h-4" />
              Lihat Kalender
            </Link>
            <Link
              href="/m"
              className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-bold shadow-md shadow-[#007c92]/25 transition"
            >
              <Home className="w-4 h-4" />
              Ke Beranda
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Tab Pemilih Hadir Kerja vs Izin / Sakit (+ Libur khusus Security) */}
          {!isCheckOut && !dinasFollowUpMode && (
            <div
              className={`glass-card rounded-3xl p-1.5 grid gap-1.5 ${
                isSecurityUser ? "grid-cols-3" : "grid-cols-2"
              }`}
            >
              <button
                type="button"
                onClick={() => handleTabSwitch("ATTENDANCE")}
                className={`py-2.5 px-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  attendanceTab === "ATTENDANCE"
                    ? "bg-[#007c92] text-white shadow-sm shadow-[#007c92]/25"
                    : "text-[#567079] hover:text-[#0f2a33] hover:bg-white/60"
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                {isSecurityUser ? "Hadir" : "Hadir Kerja"}
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch("LEAVE")}
                className={`py-2.5 px-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  attendanceTab === "LEAVE"
                    ? "bg-[#007c92] text-white shadow-sm shadow-[#007c92]/25"
                    : "text-[#567079] hover:text-[#0f2a33] hover:bg-white/60"
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                Izin / Sakit
              </button>
              {isSecurityUser && (
                <button
                  type="button"
                  onClick={() => handleTabSwitch("LIBUR")}
                  className={`py-2.5 px-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                    attendanceTab === "LIBUR"
                      ? "bg-rose-600 text-white shadow-sm shadow-rose-600/25"
                      : "text-[#567079] hover:text-rose-700 hover:bg-white/60"
                  }`}
                >
                  <CalendarOff className="w-3.5 h-3.5 shrink-0" />
                  Libur
                </button>
              )}
            </div>
          )}

          {/* Kartu Logbook Harian Wajib (Muncul setelah Check-In sebelum Check-Out) */}
          {isCheckOut && !dinasFollowUpMode && activeAtt && (
            <EmployeeLogbookCard
              attendanceId={activeAtt.id}
              initialLogbook={activeAtt.logbook ?? null}
              onSaved={(saved) =>
                setInfo((prev) =>
                  prev && prev.activeAttendance
                    ? {
                        ...prev,
                        activeAttendance: {
                          ...prev.activeAttendance,
                          logbook: saved,
                        },
                      }
                    : prev
                )
              }
            />
          )}

          {!logbookMissing && (
            <>
          {/* Kartu Informasi Opsi Libur Rolling (Khusus Security) */}
          {isLiburMode && (
            <div className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0f2a33] flex items-center gap-1.5">
                  <CalendarOff className="w-4 h-4 text-rose-500" />
                  Jadwal Libur Rolling (Security)
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  Tanpa Selfie &amp; Pulang
                </span>
              </div>
              <div className="rounded-2xl bg-rose-50/75 border border-rose-200/80 p-3 flex items-start gap-2 text-[11px] text-rose-900 leading-relaxed">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <p>
                  Khusus personel <strong>Security</strong> yang bertugas
                  bergantian (rolling). Gunakan opsi ini jika hari ini adalah
                  jadwal libur Anda agar tercatat sebagai <strong>LIBUR</strong>{" "}
                  (bukan Alpha) tanpa foto selfie.
                </p>
              </div>
            </div>
          )}

          {/* Pilihan Sub-Jenis Izin vs Sakit & Info Aturan */}
          {isLeaveMode && (
            <div className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0f2a33]">
                  Pilih Jenis Keterangan
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Tanpa Selfie &amp; Tidak Wajib Pulang
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setLeaveSubType("IZIN")}
                  className={`p-3 rounded-2xl border text-left transition ${
                    leaveSubType === "IZIN"
                      ? "bg-[#0a5e70] text-white border-[#0a5e70] shadow-md shadow-[#0a5e70]/25"
                      : "glass-tile text-[#0f2a33] hover:bg-white/75"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">Izin</span>
                    <FileText
                      className={`w-4 h-4 ${
                        leaveSubType === "IZIN"
                          ? "text-cyan-200"
                          : "text-[#008fa6]"
                      }`}
                    />
                  </div>
                  <p
                    className={`text-[10px] mt-1 ${
                      leaveSubType === "IZIN"
                        ? "text-cyan-100"
                        : "text-[#567079]"
                    }`}
                  >
                    Keperluan mendadak / keluarga
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setLeaveSubType("SAKIT")}
                  className={`p-3 rounded-2xl border text-left transition ${
                    leaveSubType === "SAKIT"
                      ? "bg-[#0a5e70] text-white border-[#0a5e70] shadow-md shadow-[#0a5e70]/25"
                      : "glass-tile text-[#0f2a33] hover:bg-white/75"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">Sakit</span>
                    <HeartPulse
                      className={`w-4 h-4 ${
                        leaveSubType === "SAKIT"
                          ? "text-rose-200"
                          : "text-rose-500"
                      }`}
                    />
                  </div>
                  <p
                    className={`text-[10px] mt-1 ${
                      leaveSubType === "SAKIT"
                        ? "text-cyan-100"
                        : "text-[#567079]"
                    }`}
                  >
                    Tidak enak badan / sakit mendadak
                  </p>
                </button>
              </div>

              <div className="rounded-2xl bg-[#eef8fb] border border-[#bfeaf2] p-3 flex items-start gap-2 text-[11px] text-[#006b7f] leading-relaxed">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#007c92]" />
                <p>
                  Khusus izin/sakit mendadak <strong>1 hari ini</strong>. Jika
                  berhalangan beberapa hari ke depan, wajib mengajukan melalui
                  menu{" "}
                  <Link href="/m/izin" className="font-extrabold underline">
                    Pengajuan Izin
                  </Link>{" "}
                  untuk persetujuan Admin.
                </p>
              </div>
            </div>
          )}

          {/* Pilihan Mode WFO / WFH (Khusus Jabatan yang Dijadwalkan WFH Hari Ini) */}
          {canChooseWfh && (
            <div className="glass-card rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0f2a33]">
                  Mode Kehadiran Hari Ini
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2]">
                  Jadwal WFH Aktif
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setWorkMode("WFO")}
                  className={`p-3 rounded-2xl border text-left transition ${
                    workMode === "WFO"
                      ? "bg-[#0a5e70] text-white border-[#0a5e70] shadow-md shadow-[#0a5e70]/25"
                      : "glass-tile text-[#0f2a33] hover:bg-white/75"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">WFO</span>
                    <Building2
                      className={`w-4 h-4 ${
                        workMode === "WFO" ? "text-cyan-200" : "text-[#008fa6]"
                      }`}
                    />
                  </div>
                  <p
                    className={`text-[10px] mt-1 ${
                      workMode === "WFO" ? "text-cyan-100" : "text-[#567079]"
                    }`}
                  >
                    Hadir di BBPOM Palembang
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setWorkMode("WFH")}
                  className={`p-3 rounded-2xl border text-left transition ${
                    workMode === "WFH"
                      ? "bg-[#0a5e70] text-white border-[#0a5e70] shadow-md shadow-[#0a5e70]/25"
                      : "glass-tile text-[#0f2a33] hover:bg-white/75"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">WFH</span>
                    <Home
                      className={`w-4 h-4 ${
                        workMode === "WFH" ? "text-cyan-200" : "text-[#008fa6]"
                      }`}
                    />
                  </div>
                  <p
                    className={`text-[10px] mt-1 ${
                      workMode === "WFH" ? "text-cyan-100" : "text-[#567079]"
                    }`}
                  >
                    Kerja dari rumah (luar area)
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Info Lepas Piket Shift Malam Kemarin */}
          {!isCheckOut && !dinasFollowUpMode && info?.yesterdayCompletedOvernight && (
            <div className="rounded-2xl bg-indigo-50/90 border border-indigo-200 px-3.5 py-2.5 text-[11px] text-indigo-950 leading-relaxed">
              <strong className="text-indigo-800">
                Lepas Piket Shift Malam Kemarin:
              </strong>{" "}
              Absensi {info.yesterdayCompletedOvernight.shiftName} Anda (masuk{" "}
              {info.yesterdayCompletedOvernight.checkInTimeLabel} &rarr; pulang{" "}
              {info.yesterdayCompletedOvernight.checkOutTimeLabel} WIB) sudah
              tercatat lengkap. Jika hari ini giliran libur, pilih tab{" "}
              <strong>Libur</strong> (atau tidak perlu absen jika kuota jaga
              sudah terisi).
            </div>
          )}

          {/* Pilihan Shift Khusus Security (Rolling Shift saat Check-In / Izin) */}
          {!isCheckOut && !dinasFollowUpMode && !isLiburMode && availableShifts.length > 0 && (
            <div className="glass-card rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0f2a33]">
                  Pilih Shift Jaga (Security)
                </span>
                <span className="text-[10px] font-semibold text-[#567079]">
                  Rolling Shift
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {availableShifts.map((sh) => {
                  const active = sh.id === selectedShiftId;
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => setSelectedShiftId(sh.id)}
                      className={`p-3 rounded-2xl border text-left transition ${
                        active
                          ? "bg-[#0a5e70] text-white border-[#0a5e70] shadow-md shadow-[#0a5e70]/25"
                          : "glass-tile text-[#0f2a33] hover:bg-white/75"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">
                          {sh.isOvernight ? "Shift Malam" : "Shift Pagi"}
                        </span>
                        {sh.isOvernight ? (
                          <Moon
                            className={`w-3.5 h-3.5 ${
                              active ? "text-cyan-300" : "text-indigo-500"
                            }`}
                          />
                        ) : (
                          <Sun
                            className={`w-3.5 h-3.5 ${
                              active ? "text-amber-300" : "text-amber-500"
                            }`}
                          />
                        )}
                      </div>
                      <p
                        className={`text-[11px] font-mono mt-1 ${
                          active ? "text-cyan-100" : "text-[#567079]"
                        }`}
                      >
                        {sh.startTime} - {sh.endTime}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Kartu GPS & Geofencing */}
          <div className="glass-card rounded-3xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0f2a33] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#008fa6]" />
                Lokasi Penempatan: {site?.name || "-"}
              </span>
              <button
                type="button"
                onClick={fetchLocation}
                className="text-xs font-semibold text-[#007c92] flex items-center gap-1 hover:underline"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Perbarui GPS
              </button>
            </div>

            {gpsLoading ? (
              <div className="text-xs text-[#567079] py-1">
                Mendeteksi koordinat GPS Anda...
              </div>
            ) : gpsError ? (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                {gpsError}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-xs text-[#567079]">
                  Jarak ke lokasi:{" "}
                  <strong className="text-[#0f2a33]">{distance ?? "-"} m</strong>{" "}
                  <span className="text-slate-400">
                    (maks. {site?.radiusMeters ?? 150} m)
                  </span>
                </div>
                {isNoSelfieMode ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                    <MapPin className="w-3.5 h-3.5" />
                    Lokasi Tercatat (Bebas Radius)
                  </span>
                ) : isInsideRadius ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#e6f7fa] text-[#007c92] border border-[#bfeaf2]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Dalam Radius
                  </span>
                ) : wfhMode ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#e6f7fa] text-[#006b7f] border border-[#bfeaf2]">
                    <Home className="w-3.5 h-3.5" />
                    Mode WFH (Luar Area)
                  </span>
                ) : dinasFollowUpMode || isDinasLanjutanActive ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    Mode Dinas (Bebas Radius)
                  </span>
                ) : adminAllowedOutsideCheckOut && isCheckOut ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Izin Pulang Luar Area (Admin)
                  </span>
                ) : allowOutside ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    Absen Dinas Luar
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Di Luar Radius
                  </span>
                )}
              </div>
            )}

            {coords && (
              <div className="glass-tile rounded-2xl p-2.5 text-[11px] text-[#567079] space-y-0.5">
                <p className="font-mono text-[#0f2a33] font-semibold">
                  Titik: {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                </p>
                <p className="leading-snug">
                  {addressLoading
                    ? "Mendeteksi alamat lengkap..."
                    : resolvedAddress ||
                      (isInsideRadius && site?.address
                        ? `${site.name}, ${site.address}`
                        : "Alamat akan ditempel pada foto sesuai titik GPS.")}
                </p>
              </div>
            )}

            {allowOutside && !isNoSelfieMode && !dinasFollowUpMode && !isDinasLanjutanActive && (
              <div className="pt-1">
                <label className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 px-3.5 py-2.5 cursor-pointer">
                  <div className="text-[11px] text-amber-900">
                    <p className="font-bold">Mode Absen Dinas (Driver)</p>
                    <p className="text-amber-800/85">
                      {!isInsideRadius && distance !== null
                        ? "Di luar area BBPOM — wajib isi keterangan dinas."
                        : "Aktifkan jika sedang tugas dinas luar."}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={dinasMode}
                    disabled={!isInsideRadius && distance !== null}
                    onChange={(e) => setIsDinasLuar(e.target.checked)}
                    className="w-4 h-4 accent-[#0a5e70]"
                  />
                </label>
              </div>
            )}

            {isCheckOut && isDinasLanjutanActive && (
              <div className="rounded-2xl bg-amber-50/85 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                <strong>Sedang Tugas Dinas:</strong> Anda dapat melakukan absen
                pulang dari lokasi dinas (di luar radius kantor).
              </div>
            )}

            {isCheckOut && !isDinasLanjutanActive && adminAllowedOutsideCheckOut && (
              <div className="rounded-2xl bg-emerald-50/85 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900">
                <strong>Izin Admin Aktif:</strong> Admin telah membuka akses
                absen pulang luar area. Setelah absen pulang ini, Anda bisa
                lanjutkan <em>Absen Masuk Dinas</em> bila sedang bertugas dinas.
              </div>
            )}

            {radiusBlocked && (
              <p className="text-[11px] text-rose-600 font-medium">
                {isCheckOut
                  ? "Anda berada di luar radius kantor. Jika sudah terlanjur berangkat dinas, hubungi Admin untuk membuka izin absen pulang luar area."
                  : canChooseWfh
                    ? "Anda berada di luar radius kantor. Silakan pilih mode WFH di atas atau mendekat ke lokasi BBPOM."
                    : "Anda wajib berada di dalam radius lokasi penempatan untuk melakukan absensi."}
              </p>
            )}
          </div>

          {/* Kartu Kamera Selfie (Tidak wajib saat mode Izin / Sakit / Libur) */}
          {!isNoSelfieMode && (
            <div className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0f2a33] flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#008fa6]" />
                  Foto Selfie Kehadiran
                </span>
                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="text-xs font-semibold text-[#007c92] flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Foto Ulang
                  </button>
                )}
              </div>

              <div className="relative w-full aspect-[3/4] max-h-[340px] rounded-2xl overflow-hidden bg-[#0b2830] flex items-center justify-center">
                {photoDataUrl ? (
                  <img
                    src={photoDataUrl}
                    alt="Preview Selfie"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover -scale-x-100 ${
                        cameraActive ? "block" : "hidden"
                      }`}
                    />
                    {!cameraActive && (
                      <div className="p-5 text-center text-xs text-slate-300 space-y-3">
                        <p>{cameraError || "Menyalakan kamera depan..."}</p>
                        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0a5e70] text-white font-semibold cursor-pointer">
                          <Upload className="w-4 h-4" />
                          Ambil / Unggah Foto Selfie
                          <input
                            type="file"
                            accept="image/*"
                            capture="user"
                            onChange={handleFallbackFile}
                            className="hidden"
                          />
                        </label>
                      </div>
                    )}
                  </>
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>

              {!photoDataUrl && cameraActive && (
                <button
                  type="button"
                  onClick={captureSelfie}
                  className="w-full py-3 rounded-full bg-[#0a5e70] hover:bg-[#074857] text-white text-sm font-bold flex items-center justify-center gap-2 transition"
                >
                  <Camera className="w-4 h-4" />
                  Ambil Foto Selfie
                </button>
              )}
            </div>
          )}

          {/* Catatan / Keterangan */}
          <div className="glass-card rounded-3xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[#0f2a33]">
                {isLiburMode
                  ? "Keterangan Libur (Opsional)"
                  : isLeaveMode
                    ? `Keterangan ${leaveSubType === "SAKIT" ? "Sakit" : "Izin"} (Wajib Jelas)`
                    : dinasMode
                      ? "Keterangan Dinas Luar"
                      : "Catatan (Opsional)"}
              </label>
              {isLeaveMode ? (
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    leaveNotesInvalid
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {trimmedNotesLength} / 20 karakter min.
                </span>
              ) : (
                dinasMode && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    Wajib diisi
                  </span>
                )
              )}
            </div>
            <textarea
              rows={isLeaveMode ? 3 : 2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isLiburMode
                  ? "Contoh: Jadwal libur rolling mingguan / lepas piket shift malam..."
                  : isLeaveMode
                    ? leaveSubType === "SAKIT"
                      ? "Contoh: Tidak dapat masuk kerja hari ini karena sedang demam tinggi dan harus beristirahat di rumah..."
                      : "Contoh: Izin tidak dapat masuk kerja hari ini karena ada urusan keluarga mendadak yang harus diselesaikan..."
                    : dinasMode
                      ? "Contoh: Mengantar sampel / dinas luar kota / antar pimpinan..."
                      : wfhMode
                        ? "Contoh: WFH hari Jumat — rekap berkas / pelayanan daring..."
                        : "Contoh: Dinas pagi di lobby utama / serah terima shift..."
              }
              className={`w-full rounded-2xl border bg-white/60 p-3 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:bg-white ${
                notesMissing || leaveNotesInvalid
                  ? "border-amber-300 focus:ring-amber-400/25 focus:border-amber-500"
                  : "border-white/80 focus:ring-[#008fa6]/20 focus:border-[#008fa6]"
              }`}
            />
            {isLeaveMode && leaveNotesInvalid && (
              <p className="text-[11px] text-amber-700 font-medium">
                Mohon tulis keterangan dengan jelas (kurang{" "}
                {20 - trimmedNotesLength} karakter lagi).
              </p>
            )}
          </div>

          {submitResult && (
            <div
              className={`rounded-2xl p-3.5 text-xs font-semibold border ${
                submitResult.ok
                  ? "bg-[#e6f7fa] border-[#bfeaf2] text-[#007c92]"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {submitResult.message}
            </div>
          )}

          {/* Tombol Kirim */}
          <button
            type="button"
            disabled={
              submitting ||
              !coords ||
              (isLiburMode
                ? false
                : isLeaveMode
                  ? leaveNotesInvalid
                  : !photoDataUrl || radiusBlocked || notesMissing)
            }
            onClick={handleSubmit}
            className={`w-full py-4 rounded-full text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50 ${
              isLiburMode
                ? "bg-rose-600 hover:bg-rose-700 shadow-rose-600/25"
                : isCheckOut
                  ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/25"
                  : "bg-gradient-to-r from-[#006b7f] via-[#009cb3] to-[#1abbd0] hover:from-[#005868] hover:to-[#008fa6] shadow-[#007c92]/25"
            }`}
          >
            <Send className="w-4 h-4" />
            {submitting
              ? isLiburMode
                ? "Menyimpan Status Libur..."
                : isLeaveMode
                  ? "Mengirim Pengajuan..."
                  : "Mengirim Absensi..."
              : isLiburMode
                ? "Kirim Status Libur"
                : isLeaveMode
                  ? `Kirim Keterangan ${leaveSubType === "SAKIT" ? "Sakit" : "Izin"}`
                  : dinasFollowUpMode
                    ? "Kirim Absen Masuk Dinas"
                    : isCheckOut
                      ? isDinasLanjutanActive
                        ? "Kirim Absen Pulang Dinas"
                        : "Kirim Absen Pulang"
                      : "Kirim Absen Masuk"}
          </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
