export const DEVICE_STORAGE_KEY = "absensi_device_id";
export const DEVICE_COOKIE_NAME = "absensi_device_id";

export interface ClientDevicePayload {
  deviceId: string;
  deviceFingerprint: string;
  deviceName: string;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(
    value
  )}; path=/; max-age=31536000; SameSite=Lax`;
}

function generateUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    ""
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(
    12,
    16
  )}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "";

  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(DEVICE_STORAGE_KEY);
  } catch {
    stored = null;
  }

  const fromCookie = readCookie(DEVICE_COOKIE_NAME);
  const id = stored || fromCookie || generateUuid();

  try {
    if (stored !== id) {
      window.localStorage.setItem(DEVICE_STORAGE_KEY, id);
    }
  } catch {
    // Abaikan jika localStorage diblokir browser
  }

  if (fromCookie !== id) {
    writeCookie(DEVICE_COOKIE_NAME, id);
  }

  return id;
}

export function getDeviceLabel(): string {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return "Perangkat Tidak Dikenal";
  }

  const ua = navigator.userAgent || "";
  let os = "Perangkat";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone/i.test(ua)) os = "iPhone";
  else if (/iPad/i.test(ua)) os = "iPad";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  const screenRes = `${window.screen?.width ?? 0}x${window.screen?.height ?? 0}`;
  return `${os} • ${browser} (${screenRes})`.slice(0, 140);
}

function getCanvasSignal(): string {
  if (typeof document === "undefined") return "";
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 180;
    canvas.height = 40;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.textBaseline = "top";
    ctx.font = "14px Arial, sans-serif";
    ctx.fillStyle = "#007c92";
    ctx.fillRect(4, 4, 80, 18);
    ctx.fillStyle = "#0b2830";
    ctx.fillText("BBPOM-DTU-FP", 8, 8);
    return canvas.toDataURL().slice(-64);
  } catch {
    return "";
  }
}

function fallbackHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x01000193);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  );
}

async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0")
      ).join("");
    }
  } catch {
    // Fallback pada origin non-HTTPS LAN IP
  }
  return fallbackHash(input);
}

export async function getClientDevicePayload(): Promise<ClientDevicePayload> {
  const deviceId = getOrCreateDeviceId();
  const deviceName = getDeviceLabel();

  if (typeof window === "undefined") {
    return { deviceId, deviceFingerprint: "", deviceName };
  }

  const signals = [
    navigator.userAgent || "",
    navigator.platform || "",
    `${window.screen?.width ?? 0}x${window.screen?.height ?? 0}`,
    String(window.devicePixelRatio ?? 1),
    String(navigator.hardwareConcurrency ?? ""),
    String(navigator.maxTouchPoints ?? 0),
    navigator.language || "",
    Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    getCanvasSignal(),
  ].join("|");

  const deviceFingerprint = (await sha256Hex(signals)).slice(0, 120);

  return {
    deviceId,
    deviceFingerprint,
    deviceName,
  };
}