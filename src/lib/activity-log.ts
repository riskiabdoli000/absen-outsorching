import { ActivityType, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface RecordActivityLogInput {
  type: ActivityType;
  actorId?: number | null;
  actorName: string;
  actorNik: string;
  actorRole: Role;
  targetUserId?: number | null;
  targetName?: string | null;
  targetNik?: string | null;
  leaveId?: number | null;
  description: string;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt?: Date;
}

/**
 * Mencatat event audit aktivitas ke tabel `activity_logs`.
 * Jika dijalankan di luar transaksi (`tx`), kegagalan tulis log tidak akan memblokir aksi utama.
 */
export async function recordActivityLog(
  input: RecordActivityLogInput,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;
  const payload: Prisma.ActivityLogCreateInput = {
    type: input.type,
    actorName: input.actorName.slice(0, 150),
    actorNik: input.actorNik.slice(0, 25),
    actorRole: input.actorRole,
    targetName: input.targetName ? input.targetName.slice(0, 150) : null,
    targetNik: input.targetNik ? input.targetNik.slice(0, 25) : null,
    leaveId: input.leaveId ?? null,
    description: input.description,
    metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
    ipAddress: input.ipAddress ? input.ipAddress.slice(0, 64) : null,
    userAgent: input.userAgent ? input.userAgent.slice(0, 255) : null,
    ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    ...(input.actorId ? { actor: { connect: { id: input.actorId } } } : {}),
    ...(input.targetUserId
      ? { targetUser: { connect: { id: input.targetUserId } } }
      : {}),
  };

  if (tx) {
    await client.activityLog.create({ data: payload });
    return;
  }

  try {
    await client.activityLog.create({ data: payload });
  } catch (err) {
    console.error("Failed to record activity log:", err);
  }
}

export function extractUserAgent(headers: Headers): string | null {
  const ua = headers.get("user-agent")?.trim();
  return ua ? ua.slice(0, 255) : null;
}

export function summarizeUserAgent(ua: string | null | undefined): string {
  if (!ua) return "-";
  const lower = ua.toLowerCase();
  let os = "Perangkat Lain";
  if (lower.includes("android")) os = "Android";
  else if (lower.includes("iphone")) os = "iPhone";
  else if (lower.includes("ipad")) os = "iPad";
  else if (lower.includes("windows")) os = "Windows";
  else if (lower.includes("mac os") || lower.includes("macintosh")) os = "macOS";
  else if (lower.includes("linux")) os = "Linux";

  let browser = "";
  if (lower.includes("edg/")) browser = "Edge";
  else if (lower.includes("chrome/") && !lower.includes("edg/"))
    browser = "Chrome";
  else if (lower.includes("firefox/")) browser = "Firefox";
  else if (lower.includes("safari/") && !lower.includes("chrome/"))
    browser = "Safari";

  return browser ? `${os} • ${browser}` : os;
}
