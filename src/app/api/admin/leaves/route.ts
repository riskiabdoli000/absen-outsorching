import { NextResponse } from "next/server";
import { LeaveStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-guard";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const where =
    status && status !== "all" ? { status: status as LeaveStatus } : {};

  const [leaves, groupedCounts] = await Promise.all([
    prisma.leaveRequest.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            nik: true,
            name: true,
            gender: true,
            position: { select: { name: true } },
            site: { select: { name: true } },
          },
        },
        reviewedBy: { select: { name: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    }),
    prisma.leaveRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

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

  return NextResponse.json({ leaves, summary });
}
