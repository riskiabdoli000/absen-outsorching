"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Edit3,
  ImagePlus,
  Loader2,
  Lock,
  Save,
  Trash2,
} from "lucide-react";
import {
  MAX_LOGBOOK_PHOTOS,
  compressLogbookImage,
  formatBytesLabel,
} from "@/lib/image-compress";

export interface LogbookPhotoItem {
  id: number;
  fileUrl: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  sortOrder?: number;
}

export interface LogbookRecord {
  id: number;
  attendanceId: number;
  workActivity: string;
  submittedAt: string;
  updatedAt: string;
  photos: LogbookPhotoItem[];
}

interface PendingPhotoItem {
  localId: string;
  file: File;
  previewUrl: string;
  originalSize: number;
  compressedSize: number;
}

export default function EmployeeLogbookCard({
  attendanceId,
  initialLogbook,
  onSaved,
}: {
  attendanceId: number;
  initialLogbook: LogbookRecord | null;
  onSaved: (saved: LogbookRecord) => void;
}) {
  const [workActivity, setWorkActivity] = useState(
    initialLogbook?.workActivity ?? ""
  );
  const [keptPhotos, setKeptPhotos] = useState<LogbookPhotoItem[]>(
    initialLogbook?.photos ?? []
  );
  const [newPhotos, setNewPhotos] = useState<PendingPhotoItem[]>([]);
  const [isEditing, setIsEditing] = useState(!initialLogbook);
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWorkActivity(initialLogbook?.workActivity ?? "");
    setKeptPhotos(initialLogbook?.photos ?? []);
    if (initialLogbook) {
      setIsEditing(false);
    }
  }, [initialLogbook]);

  useEffect(() => {
    return () => {
      newPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [newPhotos]);

  const totalPhotosCount = keptPhotos.length + newPhotos.length;
  const trimmedLen = workActivity.trim().length;
  const isSaved = Boolean(initialLogbook);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const remainingSlots = MAX_LOGBOOK_PHOTOS - totalPhotosCount;
    if (remainingSlots <= 0) {
      setErrorMsg(`Maksimal hanya ${MAX_LOGBOOK_PHOTOS} foto lampiran.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setErrorMsg(
        `Hanya ${remainingSlots} foto pertama yang diproses (maksimal ${MAX_LOGBOOK_PHOTOS} foto).`
      );
    }

    setCompressing(true);
    try {
      const processed: PendingPhotoItem[] = [];
      for (const rawFile of toProcess) {
        const res = await compressLogbookImage(rawFile);
        processed.push({
          localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file: res.file,
          previewUrl: res.previewUrl,
          originalSize: res.originalSize,
          compressedSize: res.compressedSize,
        });
      }
      setNewPhotos((prev) => [...prev, ...processed]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memproses foto lampiran."
      );
    } finally {
      setCompressing(false);
    }
  }

  function removeKeptPhoto(id: number) {
    setKeptPhotos((prev) => prev.filter((p) => p.id !== id));
  }

  function removeNewPhoto(localId: string) {
    setNewPhotos((prev) => {
      const target = prev.find((p) => p.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.localId !== localId);
    });
  }

  async function handleSaveLogbook(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (trimmedLen < 10) {
      setErrorMsg(
        "Uraian pekerjaan hari ini wajib diisi minimal 10 karakter."
      );
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("attendanceId", String(attendanceId));
      fd.append("workActivity", workActivity.trim());
      fd.append(
        "keepPhotoIds",
        JSON.stringify(keptPhotos.map((p) => p.id))
      );
      fd.append(
        "originalSizes",
        JSON.stringify(newPhotos.map((p) => p.originalSize))
      );
      for (const np of newPhotos) {
        fd.append("photos", np.file);
      }

      const res = await fetch("/api/employee/logbook", {
        method: "POST",
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || "Gagal menyimpan logbook pekerjaan.");
        return;
      }

      newPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setNewPhotos([]);
      if (json.logbook) {
        onSaved(json.logbook);
      }
      setIsEditing(false);
      setSuccessMsg(
        json.message || "Logbook berhasil disimpan. Absen pulang sudah terbuka."
      );
    } catch {
      setErrorMsg("Koneksi gagal saat menyimpan logbook. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`glass-card rounded-3xl p-4 space-y-3 border min-w-0 overflow-hidden ${
        isSaved
          ? "border-emerald-200/90 bg-emerald-50/40"
          : "border-amber-300/90 bg-amber-50/45"
      }`}
    >
      {/* Header Status Logbook */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
              isSaved
                ? "bg-emerald-600 text-white"
                : "bg-amber-500 text-white"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs font-extrabold text-[#0f2a33]">
              Logbook Pekerjaan Hari Ini
            </h2>
            <p className="text-[10px] text-[#567079] mt-0.5 leading-snug">
              {isSaved
                ? "Sudah terisi — Absen pulang siap dilakukan."
                : "Wajib diisi sebelum dapat melakukan Absen Pulang."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSaved ? (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold">
                <CheckCircle2 className="w-3 h-3" />
                Terisi
              </span>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#007c92] border border-[#bfeaf2] text-[10px] font-bold hover:bg-[#e6f7fa]"
                >
                  <Edit3 className="w-3 h-3" />
                  Ubah
                </button>
              )}
            </>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-extrabold">
              <Lock className="w-3 h-3" />
              Wajib Diisi
            </span>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-semibold text-emerald-800">
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Mode Ringkas Saat Sudah Terisi & Tidak Sedang Edit */}
      {isSaved && !isEditing && initialLogbook ? (
        <div className="rounded-2xl bg-white/80 border border-emerald-200/70 p-3 space-y-2.5 text-xs min-w-0 overflow-hidden">
          <p className="text-[#0f2a33] whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed">
            {initialLogbook.workActivity}
          </p>

          {initialLogbook.photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {initialLogbook.photos.map((p) => (
                <div
                  key={`lb-saved-${p.id}`}
                  className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square"
                >
                  <img
                    src={p.fileUrl}
                    alt="Lampiran Logbook"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0 inset-x-0 bg-[#0b2830]/75 text-white text-[9px] font-mono text-center py-0.5">
                    {formatBytesLabel(p.compressedSizeBytes)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSaveLogbook} className="space-y-3">
          {/* Input Uraian Pekerjaan */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#0f2a33]">
                Apa yang dikerjakan hari ini?{" "}
                <span className="text-rose-600">*</span>
              </label>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  trimmedLen < 10
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {trimmedLen} / 10 min.
              </span>
            </div>
            <textarea
              rows={3}
              required
              value={workActivity}
              onChange={(e) => setWorkActivity(e.target.value)}
              placeholder="Contoh: Membersihkan area lobby lantai 1-2, ruang rapat, serta merapikan perlengkapan kerja..."
              className="w-full rounded-2xl border border-[#bfeaf2] bg-white/90 p-3 text-xs text-[#0f2a33] focus:outline-none focus:ring-2 focus:ring-[#008fa6]/25 focus:border-[#008fa6]"
            />
          </div>

          {/* Lampiran Foto (Opsional, Maks 3 Foto, Maks 10MB -> Auto Compress) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0f2a33]">
                Lampiran Foto Pekerjaan{" "}
                <span className="font-normal text-[#567079]">
                  (Opsional &bull; {totalPhotosCount}/{MAX_LOGBOOK_PHOTOS})
                </span>
              </span>
              <span className="text-[9px] font-semibold text-[#007c92] bg-[#e6f7fa] border border-[#bfeaf2] px-2 py-0.5 rounded-full">
                Maks 10 MB &bull; Auto Kompres
              </span>
            </div>

            {/* Grid Thumbnail Foto Tersimpan + Baru */}
            {(keptPhotos.length > 0 || newPhotos.length > 0) && (
              <div className="grid grid-cols-3 gap-2">
                {keptPhotos.map((kp) => (
                  <div
                    key={`kept-${kp.id}`}
                    className="relative rounded-xl overflow-hidden border border-[#bfeaf2] bg-white aspect-square group"
                  >
                    <img
                      src={kp.fileUrl}
                      alt="Foto Logbook"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeKeptPhoto(kp.id)}
                      aria-label="Hapus foto"
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <span className="absolute bottom-0 inset-x-0 bg-[#0b2830]/80 text-white text-[8px] font-mono text-center py-0.5 px-1 truncate">
                      {formatBytesLabel(kp.originalSizeBytes)} &rarr;{" "}
                      {formatBytesLabel(kp.compressedSizeBytes)}
                    </span>
                  </div>
                ))}

                {newPhotos.map((np) => (
                  <div
                    key={np.localId}
                    className="relative rounded-xl overflow-hidden border-2 border-[#008fa6] bg-white aspect-square"
                  >
                    <img
                      src={np.previewUrl}
                      alt="Pratinjau Foto Kompres"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeNewPhoto(np.localId)}
                      aria-label="Hapus foto"
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <span className="absolute bottom-0 inset-x-0 bg-[#006b7f]/90 text-white text-[8px] font-mono font-bold text-center py-0.5 px-1 truncate">
                      {formatBytesLabel(np.originalSize)} &rarr;{" "}
                      {formatBytesLabel(np.compressedSize)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {totalPhotosCount < MAX_LOGBOOK_PHOTOS && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-2xl border border-dashed border-[#008fa6]/60 bg-white/75 hover:bg-white text-[#007c92] text-xs font-bold flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {compressing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Mengompres ukuran foto...
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-4 h-4" />
                      Tambah Foto Dokumentasi ({totalPhotosCount}/
                      {MAX_LOGBOOK_PHOTOS})
                    </>
                  )}
                </button>
              </>
            )}
          </div>

          {/* Tombol Simpan / Batal */}
          <div className="flex items-center gap-2 pt-1">
            {isSaved && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setIsEditing(false);
                  setWorkActivity(initialLogbook?.workActivity ?? "");
                  setKeptPhotos(initialLogbook?.photos ?? []);
                }}
                className="py-2.5 px-4 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#567079]"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={saving || compressing || trimmedLen < 10}
              className="flex-1 py-3 px-4 rounded-full bg-[#007c92] hover:bg-[#00687a] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md shadow-[#007c92]/25 transition disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menyimpan Logbook...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {isSaved ? "Perbarui Logbook" : "Simpan Logbook Hari Ini"}
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
