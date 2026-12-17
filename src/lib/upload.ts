import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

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

  return `/uploads/${folder}/${fileName}`;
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

  return `/uploads/${folder}/${fileName}`;
}
