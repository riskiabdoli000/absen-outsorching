import { NextRequest, NextResponse } from "next/server";
import {
  getSession,
  SESSION_COOKIE_NAME,
  shouldUseSecureCookie,
} from "@/lib/auth";
import { extractUserAgent, recordActivityLog } from "@/lib/activity-log";
import { extractClientIp } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (
    session &&
    (session.role === "ADMIN" || session.role === "EKSEKUTIF")
  ) {
    await recordActivityLog({
      type: "LOGOUT",
      actorId: session.userId,
      actorName: session.name,
      actorNik: session.nik,
      actorRole: session.role,
      description: `${session.name} (${session.role}) keluar (logout) dari panel monitoring.`,
      ipAddress: extractClientIp(request.headers),
      userAgent: extractUserAgent(request.headers),
    });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: shouldUseSecureCookie(request),
  });
  return response;
}
