export const MAX_LOGBOOK_RAW_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_LOGBOOK_PHOTOS = 3;
const TARGET_COMPRESSED_BYTES = 95 * 1024; // ~95 KB agar sangat hemat ruang

export interface CompressedImageResult {
  file: File;
  previewUrl: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

export function formatBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function decodeImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback ke HTMLImageElement bila browser tidak mendukung decode bitmap untuk tipe tertentu
    }
  }

  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Gagal membaca file gambar."));
    el.src = objectUrl;
  });

  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

/**
 * Mengompresi gambar (hingga 10 MB) di browser menjadi WebP/JPEG sekecil mungkin
 * dengan penurunan dimensi & kualitas bertahap.
 */
export async function compressLogbookImage(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`"${file.name}" bukan file gambar yang valid.`);
  }
  if (file.size > MAX_LOGBOOK_RAW_BYTES) {
    throw new Error(
      `Ukuran "${file.name}" (${formatBytesLabel(file.size)}) melebihi batas maksimal 10 MB.`
    );
  }

  const decoded = await decodeImageSource(file);
  try {
    const maxSideSteps = [1200, 960, 800, 640];
    const qualitySteps = [0.64, 0.5, 0.38, 0.28, 0.2];

    let bestBlob: Blob | null = null;
    let bestWidth = decoded.width;
    let bestHeight = decoded.height;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas kompresi tidak tersedia di browser ini.");
    }

    // Uji dukungan WebP sekali
    canvas.width = 2;
    canvas.height = 2;
    const webpProbe = await canvasToBlob(canvas, "image/webp", 0.5);
    const preferredMime =
      webpProbe && webpProbe.type === "image/webp"
        ? "image/webp"
        : "image/jpeg";

    for (const maxSide of maxSideSteps) {
      const scale = Math.min(
        1,
        maxSide / Math.max(decoded.width || 1, decoded.height || 1)
      );
      const targetW = Math.max(1, Math.round(decoded.width * scale));
      const targetH = Math.max(1, Math.round(decoded.height * scale));

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
      decoded.draw(ctx, targetW, targetH);

      for (const q of qualitySteps) {
        const blob = await canvasToBlob(canvas, preferredMime, q);
        if (!blob) continue;

        if (!bestBlob || blob.size < bestBlob.size) {
          bestBlob = blob;
          bestWidth = targetW;
          bestHeight = targetH;
        }

        if (blob.size <= TARGET_COMPRESSED_BYTES) {
          const ext = preferredMime === "image/webp" ? "webp" : "jpg";
          const compressedFile = new File(
            [blob],
            `logbook-${Date.now()}.${ext}`,
            { type: preferredMime }
          );
          return {
            file: compressedFile,
            previewUrl: URL.createObjectURL(blob),
            originalSize: file.size,
            compressedSize: blob.size,
            width: targetW,
            height: targetH,
          };
        }
      }
    }

    if (!bestBlob) {
      throw new Error("Gagal mengompresi gambar.");
    }

    const finalMime = bestBlob.type || "image/jpeg";
    const finalExt = finalMime === "image/webp" ? "webp" : "jpg";
    const compressedFile = new File(
      [bestBlob],
      `logbook-${Date.now()}.${finalExt}`,
      { type: finalMime }
    );

    return {
      file: compressedFile,
      previewUrl: URL.createObjectURL(bestBlob),
      originalSize: file.size,
      compressedSize: bestBlob.size,
      width: bestWidth,
      height: bestHeight,
    };
  } finally {
    decoded.cleanup();
  }
}
