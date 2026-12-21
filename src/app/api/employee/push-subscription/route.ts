import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ensureVapidConfigured,
  getNotificationSettings,
  getVapidPublicKey,
  hashEndpoint,
  sendPushToSubscriptions,
} from "@/lib/web-push";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const endpoint = new URL(request.url).searchParams.get("endpoint");
  const [subscriptions, settings] = await Promise.all([
    prisma.pushSubscription.findMany({
      where: { userId: session.userId },
      select: { id: true, endpointHash: true, updatedAt: true },
    }),
    getNotificationSettings(),
  ]);

  const currentSubscribed = endpoint
    ? subscriptions.some((s) => s.endpointHash === hashEndpoint(endpoint))
    : subscriptions.length > 0;

  return NextResponse.json({
    configured: ensureVapidConfigured(),
    publicKey: getVapidPublicKey(),
    subscribed: currentSubscribed,
    totalDevices: subscriptions.length,
    settings: {
      isEnabled: settings.isEnabled,
      checkInMinutesBefore: settings.checkInMinutesBefore,
      checkOutEnabled: settings.checkOutEnabled,
      checkOutMinutesBefore: settings.checkOutMinutesBefore,
    },
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!ensureVapidConfigured()) {
    return NextResponse.json(
      { error: "Konfigurasi VAPID server belum tersedia." },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();

    if (body.action === "test") {
      const subs = await prisma.pushSubscription.findMany({
        where: { userId: session.userId },
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      });

      if (subs.length === 0) {
        return NextResponse.json(
          { error: "Perangkat Anda belum terdaftar untuk push notifikasi." },
          { status: 400 }
        );
      }

      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { name: true },
      });

      const res = await sendPushToSubscriptions(subs, {
        title: "Tes Pengingat Absensi — BBPOM Palembang",
        body: `Halo ${user?.name || "Karyawan"}, notifikasi push di HP Anda sudah aktif dan siap digunakan!`,
        url: "/m/absen",
        tag: "bbpom-push-test",
      });

      if (res.sent === 0) {
        return NextResponse.json(
          {
            error:
              "Gagal mengirim tes notifikasi. Coba matikan lalu aktifkan ulang notifikasi.",
          },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        sent: res.sent,
        message: "Tes push notifikasi berhasil dikirim ke HP Anda.",
      });
    }

    const sub = body.subscription;
    const endpoint = sub?.endpoint ? String(sub.endpoint).trim() : "";
    const p256dh = sub?.keys?.p256dh ? String(sub.keys.p256dh).trim() : "";
    const authKey = sub?.keys?.auth ? String(sub.keys.auth).trim() : "";

    if (!endpoint || !p256dh || !authKey) {
      return NextResponse.json(
        { error: "Data push subscription tidak lengkap." },
        { status: 400 }
      );
    }

    const endpointHash = hashEndpoint(endpoint);
    const ua = request.headers.get("user-agent")?.slice(0, 250) ?? null;

    await prisma.pushSubscription.upsert({
      where: { endpointHash },
      update: {
        userId: session.userId,
        endpoint,
        p256dh,
        auth: authKey,
        userAgent: ua,
      },
      create: {
        userId: session.userId,
        endpoint,
        endpointHash,
        p256dh,
        auth: authKey,
        userAgent: ua,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Push notifikasi pengingat absensi berhasil diaktifkan.",
    });
  } catch (error) {
    console.error("Save push subscription error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan langganan notifikasi." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OUTSOURCING") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const endpoint = body.endpoint ? String(body.endpoint).trim() : null;

    if (endpoint) {
      await prisma.pushSubscription.deleteMany({
        where: {
          userId: session.userId,
          endpointHash: hashEndpoint(endpoint),
        },
      });
    } else {
      await prisma.pushSubscription.deleteMany({
        where: { userId: session.userId },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Push notifikasi pada perangkat ini dinonaktifkan.",
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menonaktifkan notifikasi." },
      { status: 500 }
    );
  }
}
