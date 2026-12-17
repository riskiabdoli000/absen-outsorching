import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "absensi_session";

export interface SessionPayload {
  userId: number;
  nik: string;
  name: string;
  role: "ADMIN" | "OUTSOURCING";
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "absensi-bbpom-palembang-dapensi-fallback-secret-key";
  return new TextEncoder().encode(secret);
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
      (payload.role === "ADMIN" || payload.role === "OUTSOURCING")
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
