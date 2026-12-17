"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Send,
  Upload,
} from "lucide-react";
import { calculateDistanceMeters } from "@/lib/geo";
import { formatTimeWib } from "@/lib/time";

interface DashboardState {
  user: {
    name: string;
    nik: string;
    position: { name: string; allowOutsideRadius: boolean } | null;
    site: {
      id: number;
      name: string;
      latitude: number;
      longitude: number;
      radiusMeters: number;
    } | null;
    shift: {
      name: string;
      startTime: string;
      endTime: string;
    } | null;
  };
  activeAttendance: {
    id: number;
    checkInTime: string | null;
    checkOutTime: string | null;
    status: string;
  } | null;
}

export default function MobileAbsenPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [info, setInfo] = useState<DashboardState | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(true);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  const [notes, setNotes] = useState("");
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

  const fetchLocation = useCallback(() => {
    setGpsLoading(true);
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError("Perangkat tidak mendukung GPS.");
      setGpsLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGpsLoading(false);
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
  }, []);

  useEffect(() => {
    fetch("/api/employee/dashboard")
      .then((res) => res.json())
      .then((json) => {
        if (!json.error) setInfo(json);
      })
      .finally(() => setLoadingInfo(false));

    fetchLocation();
    startCamera();

    return () => {
      stopCamera();
    };
  }, [fetchLocation, startCamera, stopCamera]);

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

    // Watermark waktu & lokasi di bagian bawah foto
    const nowText = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
    });
    const locText = coords
      ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
      : "GPS";
    ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
    ctx.fillRect(0, height - 44, width, 44);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(`${nowText} WIB | ${locText}`, 12, height - 16);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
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
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        stopCamera();
      }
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
  const isLeave =
    activeAtt && ["IZIN", "SAKIT", "CUTI"].includes(activeAtt.status);
  const isCheckOut = Boolean(activeAtt?.checkInTime && !activeAtt?.checkOutTime);
  const isDoneToday = Boolean(activeAtt?.checkInTime && activeAtt?.checkOutTime);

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
  const radiusBlocked = distance !== null && !isInsideRadius && !allowOutside;

  async function handleSubmit() {
    if (!coords || !photoDataUrl) return;
    setSubmitting(true);
    setSubmitResult(null);

    try {
      const res = await fetch("/api/employee/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: isCheckOut ? "CHECK_OUT" : "CHECK_IN",
          latitude: coords.lat,
          longitude: coords.lng,
          photoDataUrl,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitResult({
          ok: false,
          message: data.error || "Gagal mengirim absensi.",
        });
      } else {
        setSubmitResult({
          ok: true,
          message: data.message || "Absensi berhasil!",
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

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            {isCheckOut ? "Absen Pulang" : "Absen Masuk"}
          </h1>
          <p className="text-xs text-slate-500">
            {info?.user.shift
              ? `${info.user.shift.name} (${info.user.shift.startTime} - ${info.user.shift.endTime})`
              : "Pastikan lokasi & selfie jelas"}
          </p>
        </div>
        {isCheckOut && activeAtt?.checkInTime && (
          <span className="text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200 px-2.5 py-1 rounded-full">
            Masuk: {formatTimeWib(activeAtt.checkInTime)}
          </span>
        )}
      </div>

      {isLeave ? (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-5 text-center text-sm text-sky-900 font-medium">
          Anda tercatat sedang <strong>{activeAtt?.status}</strong> hari ini.
        </div>
      ) : isDoneToday ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <p className="text-sm font-bold text-emerald-900">
            Absen Masuk & Pulang Hari Ini Sudah Selesai
          </p>
          <p className="text-xs text-emerald-700">
            Masuk: {formatTimeWib(activeAtt?.checkInTime)} &bull; Pulang:{" "}
            {formatTimeWib(activeAtt?.checkOutTime)}
          </p>
        </div>
      ) : (
        <>
          {/* Kartu GPS & Geofencing */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-teal-600" />
                Lokasi Penempatan: {site?.name || "-"}
              </span>
              <button
                type="button"
                onClick={fetchLocation}
                className="text-xs font-semibold text-teal-700 flex items-center gap-1 hover:underline"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Perbarui GPS
              </button>
            </div>

            {gpsLoading ? (
              <div className="text-xs text-slate-500 py-1">
                Mendeteksi koordinat GPS Anda...
              </div>
            ) : gpsError ? (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                {gpsError}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-xs text-slate-600">
                  Jarak ke lokasi:{" "}
                  <strong className="text-slate-900">{distance ?? "-"} m</strong>{" "}
                  <span className="text-slate-400">
                    (maks. {site?.radiusMeters ?? 150} m)
                  </span>
                </div>
                {isInsideRadius ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Dalam Radius
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Di Luar Radius
                  </span>
                )}
              </div>
            )}

            {radiusBlocked && (
              <p className="text-[11px] text-rose-600 font-medium">
                Anda wajib berada di dalam radius lokasi penempatan untuk melakukan absensi.
              </p>
            )}
          </div>

          {/* Kartu Kamera Selfie */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-teal-600" />
                Foto Selfie Kehadiran
              </span>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={handleRetake}
                  className="text-xs font-semibold text-teal-700 flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Foto Ulang
                </button>
              )}
            </div>

            <div className="relative w-full aspect-[3/4] max-h-[340px] rounded-2xl overflow-hidden bg-slate-900 flex items-center justify-center">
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
                      <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white font-semibold cursor-pointer">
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
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 transition"
              >
                <Camera className="w-4 h-4" />
                Ambil Foto Selfie
              </button>
            )}
          </div>

          {/* Catatan Opsional */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Dinas pagi di lobby utama / serah terima shift..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          {submitResult && (
            <div
              className={`rounded-2xl p-3.5 text-xs font-semibold border ${
                submitResult.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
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
              submitting || !coords || !photoDataUrl || radiusBlocked
            }
            onClick={handleSubmit}
            className={`w-full py-4 rounded-2xl text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50 ${
              isCheckOut
                ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/25"
                : "bg-teal-600 hover:bg-teal-700 shadow-teal-600/25"
            }`}
          >
            <Send className="w-4 h-4" />
            {submitting
              ? "Mengirim Absensi..."
              : isCheckOut
                ? "Kirim Absen Pulang"
                : "Kirim Absen Masuk"}
          </button>
        </>
      )}
    </div>
  );
}
