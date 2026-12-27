import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";
import {
  ensureVapidConfigured,
  getNotificationSettings,
  getVapidSubject,
  isVapidSubjectLocal,
  sendPushToSubscriptions,
} from "@/lib/web-push";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const [setting, totalSubscriptions, subscribedUsersRaw] = await Promise.all([
    getNotificationSettings(),
    prisma.pushSubscription.count({
      where: { user: { role: "OUTSOURCING", isActive: true } },
    }),
    prisma.user.findMany({
      where: {
        role: "OUTSOURCING",
        isActive: true,
        pushSubscriptions: { some: {} },
      },
      select: {
        id: true,
        nik: true,
        name: true,
        position: { select: { name: true } },
        _count: { select: { pushSubscriptions: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    setting,
    vapidConfigured: ensureVapidConfigured(),
    vapidSubject: getVapidSubject(),
    vapidSubjectIsLocal: isVapidSubjectLocal(),
    subscribedUsers: subscribedUsersRaw.map((u) => ({
      id: u.id,
      nik: u.nik,
      name: u.name,
      positionName: u.position?.name ?? "-",
      deviceCount: u._count.pushSubscriptions,
    })),
    stats: {
      totalSubscriptions,
      subscribedUsersCount: subscribedUsersRaw.length,
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  if (!ensureVapidConfigured()) {
    return NextResponse.json(
      {
        error:
          "VAPID keys belum dikonfigurasi di .env server (NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY).",
      },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const userId = Number(body.userId);
    const customMsg = body.message
      ? String(body.message).trim().slice(0, 200)
      : "";

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Pilih 1 akun karyawan penerima uji coba terlebih dahulu." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findFirst({
      where: {
        id: userId,
        role: "OUTSOURCING",
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        pushSubscriptions: {
          select: {
            id: true,
            endpoint: true,
            p256dh: true,
            auth: true,
          },
        },
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "Akun karyawan tidak ditemukan atau tidak aktif." },
        { status: 404 }
      );
    }

    if (targetUser.pushSubscriptions.length === 0) {
      return NextResponse.json(
        {
          error: `${targetUser.name} belum mengaktifkan push notifikasi di perangkatnya.`,
        },
        { status: 400 }
      );
    }

    const res = await sendPushToSubscriptions(targetUser.pushSubscriptions, {
      title: "Uji Coba Notifikasi — Kito Hadir",
      body:
        customMsg ||
        `Halo ${targetUser.name}, uji coba push notifikasi dari Admin berhasil diterima.`,
      url: "/m/profil",
      tag: `admin-test-${targetUser.id}-${Date.now()}`,
    });

    if (res.sent === 0) {
      return NextResponse.json(
        {
          success: false,
          sent: 0,
          failed: res.failed,
          removed: res.removed,
          errors: res.errors,
          error:
            res.errors[0] ||
            `Gagal mengirim notifikasi ke perangkat ${targetUser.name}.`,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      sent: res.sent,
      failed: res.failed,
      removed: res.removed,
      errors: res.errors,
      message: `Notifikasi uji coba berhasil dikirim ke ${res.sent} perangkat milik ${targetUser.name}${
        res.failed > 0 ? ` (${res.failed} perangkat kedaluwarsa/gagal)` : ""
      }.`,
    });
  } catch (error) {
    console.error("Test push notification error:", error);
    return NextResponse.json(
      { error: "Gagal menjalankan uji coba pengiriman notifikasi." },
      { status: 500 }
    );
  }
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
    console.error("Update notification setting error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan notifikasi." },
      { status: 500 }
    );
  }
}
