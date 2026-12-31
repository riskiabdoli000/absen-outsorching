import { NextRequest, NextResponse } from "next/server";
import { ActivityType, Prisma, Role } from "@prisma/client";
import { requireAdminOrEksekutif } from "@/lib/admin-guard";
import { summarizeUserAgent } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import { getWibDateString, parseValidDateOnly } from "@/lib/time";

export async function GET(request: NextRequest) {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const todayStr = getWibDateString(new Date());
  const startDateStr = searchParams.get("startDate") || todayStr;
  const endDateStr = searchParams.get("endDate") || startDateStr;
  const typeParam = searchParams.get("type") || "all";
  const actorRoleParam = searchParams.get("actorRole") || "all";
  const search = searchParams.get("search")?.trim() ?? "";

  const startDate = parseValidDateOnly(startDateStr);
  const endDate = parseValidDateOnly(endDateStr);
  if (!startDate || !endDate) {
    return NextResponse.json(
      { error: "Format tanggal mulai/sampai tidak valid (YYYY-MM-DD)." },
      { status: 400 }
    );
  }
  if (endDate < startDate) {
    return NextResponse.json(
      { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
      { status: 400 }
    );
  }

  const validTypes = Object.values(ActivityType) as string[];
  if (typeParam !== "all" && !validTypes.includes(typeParam)) {
    return NextResponse.json(
      { error: "Filter jenis aktivitas tidak valid." },
      { status: 400 }
    );
  }

  if (actorRoleParam !== "all" && actorRoleParam !== "ADMIN" && actorRoleParam !== "EKSEKUTIF") {
    return NextResponse.json(
      { error: "Filter role pelaku hanya mendukung ADMIN atau EKSEKUTIF." },
      { status: 400 }
    );
  }

  const rangeStart = new Date(`${startDateStr}T00:00:00.000+07:00`);
  const rangeEnd = new Date(`${endDateStr}T23:59:59.999+07:00`);

  const baseWhere: Prisma.ActivityLogWhereInput = {
    createdAt: {
      gte: rangeStart,
      lte: rangeEnd,
    },
    actorRole:
      actorRoleParam === "ADMIN" || actorRoleParam === "EKSEKUTIF"
        ? (actorRoleParam as Role)
        : { in: ["ADMIN", "EKSEKUTIF"] },
  };

  if (search) {
    baseWhere.OR = [
      { actorName: { contains: search } },
      { actorNik: { contains: search } },
      { targetName: { contains: search } },
      { targetNik: { contains: search } },
      { description: { contains: search } },
      { ipAddress: { contains: search } },
    ];
  }

  const where: Prisma.ActivityLogWhereInput = {
    ...baseWhere,
    ...(typeParam !== "all" ? { type: typeParam as ActivityType } : {}),
  };

  const rawPage = Number(searchParams.get("page") ?? 1);
  const rawLimit = Number(searchParams.get("limit") ?? 20);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : 20;

  const [totalCount, groupedByType] = await Promise.all([
    prisma.activityLog.count({ where }),
    prisma.activityLog.groupBy({
      by: ["type"],
      where: baseWhere,
      _count: { _all: true },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const page = Number.isFinite(rawPage)
    ? Math.min(totalPages, Math.max(1, Math.floor(rawPage)))
    : 1;

  const rows = await prisma.activityLog.findMany({
    where,
    include: {
      actor: {
        select: {
          id: true,
          avatarUrl: true,
          gender: true,
          position: { select: { name: true } },
        },
      },
      targetUser: {
        select: {
          id: true,
          position: { select: { name: true } },
        },
      },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * limit,
    take: limit,
  });

  const summary = {
    total: 0,
    loginCount: 0,
    logoutCount: 0,
    approveCount: 0,
    rejectCount: 0,
  };
  for (const g of groupedByType) {
    summary.total += g._count._all;
    if (g.type === "LOGIN") summary.loginCount = g._count._all;
    else if (g.type === "LOGOUT") summary.logoutCount = g._count._all;
    else if (g.type === "APPROVE_LEAVE") summary.approveCount = g._count._all;
    else if (g.type === "REJECT_LEAVE") summary.rejectCount = g._count._all;
  }

  const logs = rows.map(({ metadataJson, ...row }) => {
    let metadata: Record<string, unknown> | null = null;
    if (metadataJson) {
      try {
        metadata = JSON.parse(metadataJson) as Record<string, unknown>;
      } catch {
        metadata = null;
      }
    }
    return {
      ...row,
      metadata,
      deviceSummary: summarizeUserAgent(row.userAgent),
    };
  });

  return NextResponse.json({
    logs,
    summary,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages,
    },
  });
}
