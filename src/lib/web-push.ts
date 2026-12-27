import crypto from "node:crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";

let vapidInitialized = false;

export function getVapidPublicKey(): string | null {
  return (
    process.env.VAPID_PUBLIC_KEY?.trim() ||
    process.env["NEXT_PUBLIC_VAPID_PUBLIC_KEY"]?.trim() ||
    null
  );
}

export function getVapidSubject(): string {
  return (
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@bbpompalembang.go.id"
  );
}

export function isVapidSubjectLocal(): boolean {
  return /\.local(?:$|[:/?#])/i.test(getVapidSubject());
}

export function ensureVapidConfigured(): boolean {
  if (vapidInitialized) return true;
  const publicKey = getVapidPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = getVapidSubject();

  if (!publicKey || !privateKey) {
    return false;
  }

  setVapidDetails(subject, publicKey, privateKey);
  vapidInitialized = true;
  return true;
}

export function hashEndpoint(endpoint: string): string {
  return crypto.createHash("sha256").update(endpoint).digest("hex");
}

export async function getNotificationSettings() {
  const existing = await prisma.notificationSetting.findUnique({
    where: { id: 1 },
  });
  if (existing) return existing;

  return prisma.notificationSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      isEnabled: true,
      checkInMinutesBefore: 30,
      checkOutEnabled: true,
      checkOutMinutesBefore: 0,
    },
  });
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export async function sendPushToSubscriptions(
  subscriptions: Array<{
    id: number;
    endpoint: string;
    p256dh: string;
    auth: string;
  }>,
  payload: PushPayload
): Promise<{
  sent: number;
  failed: number;
  removed: number;
  errors: string[];
}> {
  if (!ensureVapidConfigured()) {
    return {
      sent: 0,
      failed: subscriptions.length,
      removed: 0,
      errors: ["VAPID keys belum dikonfigurasi pada server."],
    };
  }
  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, removed: 0, errors: [] };
  }

  const bodyStr = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/m/absen",
    tag: payload.tag || "bbpom-absensi-reminder",
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-192x192.png",
  });

  let sent = 0;
  let failed = 0;
  const expiredIds: number[] = [];
  const errors: string[] = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          bodyStr,
          { TTL: 3600 }
        );
        sent++;
      } catch (err: unknown) {
        failed++;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        const rawBody =
          typeof err === "object" && err !== null && "body" in err
            ? String((err as { body?: unknown }).body ?? "")
            : "";
        const errMessage =
          err instanceof Error ? err.message : "Unknown Web Push error";

        let host = "unknown";
        try {
          host = new URL(sub.endpoint).host;
        } catch {
          // Abaikan URL tidak valid
        }

        const detail = statusCode
          ? `HTTP ${statusCode} (${host}): ${rawBody || errMessage}`.slice(
              0,
              180
            )
          : `${host}: ${errMessage}`.slice(0, 180);

        errors.push(detail);
        console.error("Web push send error:", {
          subscriptionId: sub.id,
          host,
          statusCode,
          body: rawBody,
          message: errMessage,
        });

        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await prisma.pushSubscription
      .deleteMany({
        where: { id: { in: expiredIds } },
      })
      .catch(() => {});
  }

  return { sent, failed, removed: expiredIds.length, errors };
}
