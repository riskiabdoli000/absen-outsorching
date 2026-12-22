"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Info,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

interface AvatarPickerModalProps {
  open: boolean;
  currentAvatarUrl: string | null;
  defaultAvatarUrl: string;
  hasCustomAvatar: boolean;
  positionName: string;
  onClose: () => void;
  onSaved: (newAvatarUrl: string | null, message: string) => void;
}

interface ImageInspection {
  width: number;
  height: number;
  isSquare: boolean;
  hasTransparency: boolean;
}

async function inspectAvatarImage(file: File): Promise<{
  previewUrl: string;
  inspection: ImageInspection;
}> {
  const previewUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca file gambar."));
      el.src = previewUrl;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height) {
      throw new Error("Dimensi gambar tidak valid.");
    }

    const maxSample = 256;
    const scale = Math.min(1, maxSample / Math.max(width, height));
    const sw = Math.max(1, Math.round(width * scale));
    const sh = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Browser tidak mendukung pemeriksaan gambar.");
    }

    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;

    let transparentPixels = 0;
    const totalPixels = sw * sh;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 250) {
        transparentPixels++;
      }
    }

    // Minimal ada sedikit area piksel transparan (mis. > 0.5% atau >= 4 piksel)
    const hasTransparency =
      transparentPixels >= 4 && transparentPixels / totalPixels >= 0.005;
    const isSquare = Math.abs(width - height) <= Math.max(2, Math.round(width * 0.02));

    return {
      previewUrl,
      inspection: {
        width,
        height,
        isSquare,
        hasTransparency,
      },
    };
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    throw err;
  }
}

export default function AvatarPickerModal({
  open,
  currentAvatarUrl,
  defaultAvatarUrl,
  hasCustomAvatar,
  positionName,
  onClose,
  onSaved,
}: AvatarPickerModalProps) {
  const [mounted, setMounted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspection | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!open) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setSelectedFile(null);
      setInspection(null);
      setErrorMsg(null);
    }
  }, [open, previewUrl]);

  if (!open || !mounted) return null;

  const busy = saving || resetting;
  const activePreviewSrc =
    previewUrl || currentAvatarUrl || defaultAvatarUrl;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);

    if (file.type !== "image/png" && file.type !== "image/webp") {
      setSelectedFile(null);
      setInspection(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setErrorMsg(
        "Format wajib PNG atau WebP karena avatar harus memiliki latar belakang transparan (bukan JPG)."
      );
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setSelectedFile(null);
      setInspection(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setErrorMsg("Ukuran file avatar maksimal 2 MB.");
      return;
    }

    try {
      const result = await inspectAvatarImage(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(result.previewUrl);
      setInspection(result.inspection);

      if (!result.inspection.hasTransparency) {
        setSelectedFile(null);
        setErrorMsg(
          "Gambar belum memiliki latar belakang transparan. Wajib gunakan gambar dengan background transparan (hapus background terlebih dahulu)."
        );
        return;
      }

      setSelectedFile(file);
    } catch (err) {
      setSelectedFile(null);
      setInspection(null);
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memeriksa file gambar."
      );
    }
  }

  async function handleUpload() {
    if (!selectedFile || !inspection?.hasTransparency) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("avatar", selectedFile);

      const res = await fetch("/api/employee/avatar", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Gagal menyimpan avatar.");
        return;
      }
      onSaved(
        json.avatarUrl ?? null,
        json.message || "Avatar profil berhasil diperbarui."
      );
    } catch {
      setErrorMsg("Koneksi terputus saat mengunggah avatar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDefault() {
    setResetting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/employee/avatar", {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Gagal mengembalikan avatar default.");
        return;
      }
      onSaved(
        null,
        json.message || "Avatar berhasil dikembalikan ke default jabatan."
      );
    } catch {
      setErrorMsg("Koneksi terputus saat mereset avatar.");
    } finally {
      setResetting(false);
    }
  }

  return createPortal(
    <div
      onClick={() => {
        if (!busy) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-modal-title"
      className="fixed inset-0 z-[100] bg-[#0b2830]/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[390px] bg-white rounded-[1.75rem] p-5 shadow-2xl border border-[#d4ecf2] space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="avatar-modal-title"
              className="text-base font-extrabold text-[#0f2a33]"
            >
              Ganti Avatar Profil
            </h2>
            <p className="text-[11px] text-[#567079] mt-0.5">
              Avatar lama otomatis terhapus saat diganti foto baru.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="p-2 rounded-full bg-[#f4fafc] hover:bg-[#e6f7fa] text-[#567079] border border-[#bfeaf2] transition disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aturan Wajib & Anjuran */}
        <div className="rounded-2xl bg-[#eef8fb] border border-[#bfeaf2] p-3.5 space-y-2 text-[11px] text-[#0f2a33]">
          <p className="font-extrabold text-[#006b7f] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            Ketentuan Gambar Avatar
          </p>
          <ul className="space-y-1 text-[#567079] list-disc pl-4 leading-relaxed">
            <li>
              <strong className="text-rose-700">Wajib:</strong> Latar belakang{" "}
              <strong className="text-[#0f2a33]">transparan</strong> (format{" "}
              <strong className="text-[#0f2a33]">PNG</strong> atau{" "}
              <strong className="text-[#0f2a33]">WebP</strong>), maks. 2 MB.
            </li>
            <li>
              <strong className="text-[#007c92]">Disarankan (Opsional):</strong>{" "}
              Rasio ukuran <strong className="text-[#0f2a33]">1:1</strong>{" "}
              (persegi, mis. 512&times;512 px) agar rapi di kartu profil &amp;
              beranda.
            </li>
          </ul>
        </div>

        {/* Preview Simulasi di Atas Background Cyan-Teal */}
        <div className="relative rounded-2xl bg-gradient-to-br from-[#006b7f] via-[#009cb3] to-[#20c5d8] p-4 text-white overflow-hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20">
                <Sparkles className="w-3 h-3" />
                {previewUrl
                  ? "Pratinjau Avatar Baru"
                  : hasCustomAvatar
                    ? "Avatar Custom Aktif"
                    : `Default ${positionName}`}
              </span>
              <p className="text-[11px] text-cyan-50/90 leading-snug">
                Pastikan karakter menyatu bersih tanpa kotak putih di belakang.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-16 h-16 flex items-end justify-center">
                <img
                  src={activePreviewSrc}
                  alt="Preview Avatar"
                  className="max-h-16 w-auto object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)]"
                />
              </div>
              <div className="w-12 h-12 rounded-full bg-white/20 border-2 border-white/60 overflow-hidden shrink-0">
                <img
                  src={activePreviewSrc}
                  alt="Preview Lingkaran"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Status Inspeksi Gambar Terpilih */}
        {inspection && (
          <div className="space-y-1.5 text-[11px]">
            <div
              className={`rounded-xl px-3 py-2 border flex items-center gap-2 font-semibold ${
                inspection.hasTransparency
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              {inspection.hasTransparency ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Transparansi OK ({inspection.width}&times;{inspection.height}{" "}
                    px)
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Latar belakang tidak transparan</span>
                </>
              )}
            </div>

            {inspection.hasTransparency && !inspection.isSquare && (
              <div className="rounded-xl px-3 py-2 border bg-amber-50 text-amber-800 border-amber-200 flex items-center gap-2 font-medium">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Ukuran {inspection.width}&times;{inspection.height} px (bukan
                  1:1). Tetap bisa disimpan, namun 1:1 lebih disarankan.
                </span>
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5 text-[11px] font-semibold text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Tombol Pilih & Simpan */}
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="py-2.5 px-3 rounded-2xl bg-[#f4fafc] hover:bg-[#e6f7fa] border border-[#bfeaf2] text-[#006b7f] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4" />
              {selectedFile ? "Ganti File" : "Pilih Gambar"}
            </button>

            <button
              type="button"
              disabled={busy || !selectedFile || !inspection?.hasTransparency}
              onClick={handleUpload}
              className="py-2.5 px-3 rounded-2xl bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-[#007c92]/25 transition disabled:opacity-45"
            >
              <Upload className="w-4 h-4" />
              {saving ? "Menyimpan..." : "Simpan Avatar"}
            </button>
          </div>

          {hasCustomAvatar && (
            <button
              type="button"
              disabled={busy}
              onClick={handleResetDefault}
              className="w-full py-2.5 px-3 rounded-2xl bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-700 hover:text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {resetting
                ? "Mengembalikan Default..."
                : "Kembali ke Avatar Default Jabatan"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
