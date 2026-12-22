import { NextRequest, NextResponse } from "next/server";
import { getSession, shouldUseSecureCookie } from "@/lib/auth";
import {
  DEVICE_COOKIE_NAME,
  evaluateAndBindEmployeeDevice,
  extractDeviceInfo,
} from "@/lib/device-server";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const cookieDeviceId = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
    const deviceInfo = extractDeviceInfo(body, cookieDeviceId);

    const evaluation = await evaluateAndBindEmployeeDevice({
      userId: session.userId,
      role: session.role,
      device: deviceInfo,
    });

    const response = NextResponse.json({
      isDeviceMismatch: evaluation.isDeviceMismatch,
      isOwnedByOther: evaluation.isOwnedByOther,
      deviceOwnerName: evaluation.deviceOwnerName,
      deviceOwnerNik: evaluation.deviceOwnerNik,
      deviceMismatchNote: evaluation.deviceMismatchNote,
      boundNow: evaluation.boundNow,
    });

    if (deviceInfo.deviceId && cookieDeviceId !== deviceInfo.deviceId) {
      response.cookies.set(DEVICE_COOKIE_NAME, deviceInfo.deviceId, {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        secure: shouldUseSecureCookie(request),
      });
    }

    return response;
  } catch (error) {
    console.error("Device check error:", error);
    return NextResponse.json(
      { error: "Gagal memeriksa perangkat." },
      { status: 500 }
    );
  }
}