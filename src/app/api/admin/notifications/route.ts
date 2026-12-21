import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import {
  ensureVapidConfigured,
  getNotificationSettings,
  sendPushToSubscriptions,
} from "@/lib/web-push";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const [setting, totalSubscriptions, subscribedUsersCount] = await Promise.all([
    getNotificationSettings(),
    prisma.pushSubscription.count({
      where: { user: { role: "OUTSOURCING", isActive: true } },
    }),
    prisma.user.count({
      where: {
        role: "OUTSOURCING",
        isActive: true,
        pushSubscriptions: { some: {} },
      },
    }),
  ]);

  return NextResponse.json({
    setting,
    vapidConfigured: ensureVapidConfigured(),
    stats: {
      totalSubscriptions,
      subscribedUsersCount,
    },
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const isEnabled =
      body.isEnabled !== undefined ? Boolean(body.isEnabled) : undefined;
    const checkOutEnabled =
      body.checkOutEnabled !== undefined
        ? Boolean(body.checkOutEnabled)
        : undefined;

    let checkInMinutesBefore: number | undefined;
    if (body.checkInMinutesBefore !== undefined) {
      const n = Number(body.checkInMinutesBefore);
      if (!Number.isFinite(n) || n < 0 || n > 180) {
        return NextResponse.json(
          { error: "Rentang pengingat masuk harus antara 0 hingga 180 menit." },
          { status: 400 }
        );
      }
      checkInMinutesBefore = Math.round(n);
    }

    let checkOutMinutesBefore: number | undefined;
    if (body.checkOutMinutesBefore !== undefined) {
      const n = Number(body.checkOutMinutesBefore);
      if (!Number.isFinite(n) || n < 0 || n > 180) {
        return NextResponse.json(
          {
            error: "Rentang pengingat pulang harus antara 0 hingga 180 menit.",
          },
          { status: 400 }
        );
      }
      checkOutMinutesBefore = Math.round(n);
    }

    const updated = await prisma.notificationSetting.upsert({
      where: { id: 1 },
      update: {
        ...(isEnabled !== undefined ? { isEnabled } : {}),
        ...(checkInMinutesBefore !== undefined ? { checkInMinutesBefore } : {}),
        ...(checkOutEnabled !== undefined ? { checkOutEnabled } : {}),
        ...(checkOutMinutesBefore !== undefined
          ? { checkOutMinutesBefore }
          : {}),
      },
      create: {
        id: 1,
        isEnabled: isEnabled ?? true,
        checkInMinutesBefore: checkInMinutesBefore ?? 30,
        checkOutEnabled: checkOutEnabled ?? true,
        checkOutMinutesBefore: checkOutMinutesBefore ?? 0,
      },
    });

    return NextResponse.json({
      success: true,
      setting: updated,
      message: "Pengaturan pengingat notifikasi berhasil disimpan.",
    });
  } catch (error) {
    console.error("Update notification settings error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan notifikasi." },
      { status: 500 }
    );
  }
}

export async function POST() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const subs = await prisma.pushSubscription.findMany({
      where: { user: { role: "OUTSOURCING", isActive: true } },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });

    if (subs.length === 0) {
      return NextResponse.json(
        {
          error:
            "Belum ada karyawan outsourcing yang mengaktifkan push notifikasi.",
        },
        { status: 400 }
      );
    }

    const res = await sendPushToSubscriptions(subs, {
      title: "Pengingat Absensi — BBPOM Palembang",
      body: "Ini adalah pesan uji pengingat absensi dari Administrator. Pastikan lokasi GPS aktif saat melakukan absensi.",
      url: "/m/absen",
      tag: "bbpom-admin-test",
    });

    return NextResponse.json({
      success: true,
      ...res,
      message: `Notifikasi uji berhasil dikirim ke ${res.sent} perangkat terdaftar.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengirim notifikasi uji." },
      { status: 500 }
    );
  }
}
