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

  const leaves = await prisma.leaveRequest.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          nik: true,
          name: true,
          position: { select: { name: true } },
          site: { select: { name: true } },
        },
      },
      reviewedBy: { select: { name: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ leaves });
}
