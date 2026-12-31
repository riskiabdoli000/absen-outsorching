import { NextResponse } from "next/server";
import { LeaveStatus, Prisma } from "@prisma/client";
import { requireAdminOrEksekutif } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await requireAdminOrEksekutif();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim() ?? "";
  const rawPage = Number(searchParams.get("page") ?? 1);
  const rawLimit = Number(searchParams.get("limit") ?? 18);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : 18;

  const where: Prisma.LeaveRequestWhereInput = {};
  if (status && status !== "all") {
    where.status = status as LeaveStatus;
  }
  if (search) {
    where.OR = [
      { reason: { contains: search } },
      { user: { name: { contains: search } } },
      { user: { nik: { contains: search } } },
      { user: { position: { name: { contains: search } } } },
    ];
  }

  const [totalCount, groupedCounts] = await Promise.all([
    prisma.leaveRequest.count({ where }),
    prisma.leaveRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const page = Number.isFinite(rawPage)
    ? Math.min(totalPages, Math.max(1, Math.floor(rawPage)))
    : 1;

  const leaves = await prisma.leaveRequest.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          nik: true,
          name: true,
          gender: true,
          avatarUrl: true,
          position: { select: { name: true } },
          site: { select: { name: true } },
        },
      },
      reviewedBy: { select: { name: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    skip: (page - 1) * limit,
    take: limit,
  });

  const summary = {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  };

  for (const g of groupedCounts) {
    summary.total += g._count._all;
    if (g.status === "PENDING") summary.pending = g._count._all;
    else if (g.status === "APPROVED") summary.approved = g._count._all;
    else if (g.status === "REJECTED") summary.rejected = g._count._all;
  }

  return NextResponse.json({
    leaves,
    summary,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages,
    },
  });
}
