import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  shouldUseSecureCookie,
  signSessionToken,
} from "@/lib/auth";
import {
  DEVICE_COOKIE_NAME,
  evaluateAndBindEmployeeDevice,
  extractDeviceInfo,
} from "@/lib/device-server";
import { extractUserAgent, recordActivityLog } from "@/lib/activity-log";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  extractClientIp,
  formatRetryWaitId,
  recordLoginFailure,
} from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const identifier = String(body.identifier ?? "").trim();
    const password = String(body.password ?? "");
    const cookieDeviceId = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
    const deviceInfo = extractDeviceInfo(body, cookieDeviceId);

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "NIK/Email dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    const clientIp = extractClientIp(request.headers);
    const rateCheck = checkLoginRateLimit(clientIp, identifier);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login gagal. Silakan coba lagi dalam ${formatRetryWaitId(
            rateCheck.retryAfterSeconds
          )}.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ nik: identifier }, { email: identifier.toLowerCase() }],
      },
      include: {
        position: true,
        site: true,
        shift: true,
      },
    });

    if (!user) {
      const failRes = recordLoginFailure(clientIp, identifier);
      if (failRes.blocked) {
        return NextResponse.json(
          {
            error: `Terlalu banyak percobaan login gagal. Silakan coba lagi dalam ${formatRetryWaitId(
              failRes.retryAfterSeconds
            )}.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(failRes.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "NIK/Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Akun Anda dinonaktifkan. Hubungi Admin." },
        { status: 403 }
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      const failRes = recordLoginFailure(clientIp, identifier);
      if (failRes.blocked) {
        return NextResponse.json(
          {
            error: `Terlalu banyak percobaan login gagal. Silakan coba lagi dalam ${formatRetryWaitId(
              failRes.retryAfterSeconds
            )}.`,
          },
          {
            status: 429,
            headers: { "Retry-After": String(failRes.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "NIK/Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    clearLoginFailures(clientIp, identifier);

    const deviceEval = await evaluateAndBindEmployeeDevice({
      userId: user.id,
      role: user.role,
      device: deviceInfo,
    });

    if (user.role === "ADMIN" || user.role === "EKSEKUTIF") {
      await recordActivityLog({
        type: "LOGIN",
        actorId: user.id,
        actorName: user.name,
        actorNik: user.nik,
        actorRole: user.role,
        description: `${user.name} (${user.role}) masuk ke panel monitoring.`,
        metadata: {
          deviceName: deviceInfo.deviceName ?? null,
        },
        ipAddress: clientIp,
        userAgent: extractUserAgent(request.headers),
      });
    }

    const token = await signSessionToken({
      userId: user.id,
      nik: user.nik,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        nik: user.nik,
        name: user.name,
        email: user.email,
        role: user.role,
        position: user.position?.name ?? null,
        site: user.site?.name ?? null,
        shift: user.shift?.name ?? null,
      },
      device: {
        isMismatch: deviceEval.isDeviceMismatch,
        note: deviceEval.deviceMismatchNote,
        boundNow: deviceEval.boundNow,
      },
    });

    const useSecureCookie = shouldUseSecureCookie(request);

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 hari
      secure: useSecureCookie,
    });

    if (deviceInfo.deviceId) {
      response.cookies.set(DEVICE_COOKIE_NAME, deviceInfo.deviceId, {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365, // 1 tahun
        secure: useSecureCookie,
      });
    }

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
