import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "absensi_session";

export interface SessionPayload {
  userId: number;
  nik: string;
  name: string;
  role: "ADMIN" | "OUTSOURCING" | "EKSEKUTIF";
}

const DEV_FALLBACK_SECRET = "absensi-bbpom-palembang-dev-only-secret-key";

function getSecretKey(): Uint8Array {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret) {
    return new TextEncoder().encode(envSecret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET environment variable wajib diatur saat berjalan di production."
    );
  }
  return new TextEncoder().encode(DEV_FALLBACK_SECRET);
}

export function shouldUseSecureCookie(request: {
  headers: Headers;
  nextUrl?: { protocol: string };
  url?: string;
}): boolean {
  const envOverride = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (envOverride === "true") return true;
  if (envOverride === "false") return false;

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }

  if (request.nextUrl?.protocol) {
    return request.nextUrl.protocol === "https:";
  }

  if (request.url) {
    return request.url.startsWith("https://");
  }

  return false;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId === "number" &&
      typeof payload.nik === "string" &&
      typeof payload.name === "string" &&
      (payload.role === "ADMIN" ||
        payload.role === "OUTSOURCING" ||
        payload.role === "EKSEKUTIF")
    ) {
      return {
        userId: payload.userId,
        nik: payload.nik,
        name: payload.name,
        role: payload.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
