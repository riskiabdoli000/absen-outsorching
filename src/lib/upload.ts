import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

export const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB

function isPngBuffer(buf: Buffer): boolean {
  if (buf.byteLength < 29) return false;
  return (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function pngSupportsTransparency(buf: Buffer): boolean {
  // Byte 25 di IHDR adalah Color Type: 4 = Grayscale+Alpha, 6 = RGBA
  const colorType = buf[25];
  if (colorType === 4 || colorType === 6) return true;
  // Cek chunk tRNS untuk indexed/palette atau color key transparency
  return buf.includes(Buffer.from("tRNS", "ascii"));
}

function isWebpBuffer(buf: Buffer): boolean {
  if (buf.byteLength < 16) return false;
  return (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

function webpSupportsTransparency(buf: Buffer): boolean {
  if (buf.byteLength < 21) return false;
  const chunkFourCC = buf.subarray(12, 16).toString("ascii");
  if (chunkFourCC === "VP8X") {
    // Byte 20 bit 4 (0x10) menandakan flag alpha pada VP8X
    if ((buf[20] & 0x10) !== 0) return true;
  }
  if (chunkFourCC === "VP8L" && buf.byteLength >= 25) {
    // Bit 28 (byte 24 bit 4 / 0x10) adalah alpha_is_used pada VP8L lossless
    if ((buf[24] & 0x10) !== 0) return true;
  }
  return buf.includes(Buffer.from("ALPH", "ascii"));
}

function isJpegBuffer(buf: Buffer): boolean {
  if (buf.byteLength < 3) return false;
  return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

export async function saveBrandingFile(
  file: File,
  prefix: string
): Promise<string> {
  if (file.size <= 0) {
    throw new Error("File gambar kosong.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran gambar maksimal 5 MB.");
  }

  const allowedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const ext = allowedTypes[file.type];
  if (!ext) {
    throw new Error("Format gambar harus JPG, PNG, atau WebP.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (ext === "jpg" && !isJpegBuffer(buffer)) {
    throw new Error("File JPG tidak valid.");
  } else if (ext === "png" && !isPngBuffer(buffer)) {
    throw new Error("File PNG tidak valid.");
  } else if (ext === "webp" && !isWebpBuffer(buffer)) {
    throw new Error("File WebP tidak valid.");
  }

  const targetDir = path.join(UPLOAD_ROOT, "branding");
  await mkdir(targetDir, { recursive: true });

  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const fullPath = path.join(targetDir, fileName);
  await writeFile(fullPath, buffer);

  return `/api/uploads/branding/${fileName}`;
}

export async function saveAvatarFile(
  file: File,
  prefix: string
): Promise<string> {
  if (file.size <= 0) {
    throw new Error("File avatar kosong.");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("Ukuran file avatar maksimal 2 MB.");
  }

  const allowedTypes: Record<string, string> = {
    "image/png": "png",
    "image/webp": "webp",
  };
  const ext = allowedTypes[file.type];
  if (!ext) {
    throw new Error(
      "Avatar wajib menggunakan format PNG atau WebP dengan latar belakang transparan."
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (ext === "png") {
    if (!isPngBuffer(buffer)) {
      throw new Error("File PNG tidak valid.");
    }
    if (!pngSupportsTransparency(buffer)) {
      throw new Error(
        "Gambar PNG belum memiliki kanal transparansi. Pastikan latar belakang gambar transparan."
      );
    }
  } else {
    if (!isWebpBuffer(buffer)) {
      throw new Error("File WebP tidak valid.");
    }
    if (!webpSupportsTransparency(buffer)) {
      throw new Error(
        "Gambar WebP belum memiliki kanal transparansi. Pastikan latar belakang gambar transparan."
      );
    }
  }

  const targetDir = path.join(UPLOAD_ROOT, "avatars");
  await mkdir(targetDir, { recursive: true });

  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const fullPath = path.join(targetDir, fileName);
  await writeFile(fullPath, buffer);

  return `/api/uploads/avatars/${fileName}`;
}

export async function saveLogbookPhotoFile(
  file: File,
  prefix: string
): Promise<{ fileUrl: string; sizeBytes: number }> {
  if (file.size <= 0) {
    throw new Error("File foto logbook kosong.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran foto hasil kompresi terlalu besar (maks 5 MB).");
  }

  const allowedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const ext = allowedTypes[file.type];
  if (!ext) {
    throw new Error("Format foto logbook harus JPG, PNG, atau WebP.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (ext === "jpg" && !isJpegBuffer(buffer)) {
    throw new Error("File JPG foto logbook tidak valid.");
  } else if (ext === "png" && !isPngBuffer(buffer)) {
    throw new Error("File PNG foto logbook tidak valid.");
  } else if (ext === "webp" && !isWebpBuffer(buffer)) {
    throw new Error("File WebP foto logbook tidak valid.");
  }

  const targetDir = path.join(UPLOAD_ROOT, "logbooks");
  await mkdir(targetDir, { recursive: true });

  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const fullPath = path.join(targetDir, fileName);
  await writeFile(fullPath, buffer);

  return {
    fileUrl: `/api/uploads/logbooks/${fileName}`,
    sizeBytes: buffer.byteLength,
  };
}

export async function saveBase64Image(
  dataUrl: string,
  folder: "attendances" | "leaves",
  prefix: string
): Promise<string> {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
  if (!match) {
    throw new Error("Format gambar tidak valid. Gunakan PNG, JPG, atau WebP.");
  }

  const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], "base64");

  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran gambar maksimal 5 MB.");
  }

  const targetDir = path.join(UPLOAD_ROOT, folder);
  await mkdir(targetDir, { recursive: true });

  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const fullPath = path.join(targetDir, fileName);
  await writeFile(fullPath, buffer);

  return `/api/uploads/${folder}/${fileName}`;
}

export async function saveUploadedFile(
  file: File,
  folder: "attendances" | "leaves",
  prefix: string
): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran lampiran maksimal 5 MB.");
  }

  const allowedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
  };

  const ext = allowedTypes[file.type];
  if (!ext) {
    throw new Error("Format lampiran harus JPG, PNG, WebP, atau PDF.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const targetDir = path.join(UPLOAD_ROOT, folder);
  await mkdir(targetDir, { recursive: true });

  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const fullPath = path.join(targetDir, fileName);
  await writeFile(fullPath, buffer);

  return `/api/uploads/${folder}/${fileName}`;
}

export async function deleteUploadedFile(
  fileUrl: string | null | undefined
): Promise<void> {
  if (!fileUrl) return;
  const normalized = fileUrl
    .replace(/^\/api\/uploads\//, "")
    .replace(/^\/uploads\//, "");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length !== 2) return;

  const [folder, fileName] = parts;
  if (
    folder !== "attendances" &&
    folder !== "leaves" &&
    folder !== "avatars" &&
    folder !== "branding" &&
    folder !== "logbooks"
  ) {
    return;
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) return;

  const targetPath = path.resolve(UPLOAD_ROOT, folder, fileName);
  const resolvedRoot = path.resolve(UPLOAD_ROOT);
  if (!targetPath.startsWith(resolvedRoot + path.sep)) return;

  try {
    await unlink(targetPath);
  } catch {
    // Abaikan jika file sudah terhapus atau tidak ada
  }
}
