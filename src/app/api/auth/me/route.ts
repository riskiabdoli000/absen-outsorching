import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveEffectiveShiftTimes } from "@/lib/work-schedule";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      nik: true,
      name: true,
      gender: true,
      avatarUrl: true,
      email: true,
      phone: true,
      role: true,
      companyName: true,
      boundDeviceId: true,
      boundDeviceName: true,
      deviceBoundAt: true,
      isActive: true,
      position: {
        select: {
          id: true,
          name: true,
          allowOutsideRadius: true,
          wfhDays: true,
          offDays: true,
          workSchedules: {
            orderBy: { dayOfWeek: "asc" },
            select: {
              id: true,
              dayOfWeek: true,
              mode: true,
              earlyOutMinutes: true,
              customStartTime: true,
              customEndTime: true,
              notes: true,
            },
          },
        },
      },
      site: {
        select: {
          id: true,
          name: true,
          clientName: true,
          address: true,
          latitude: true,
          longitude: true,
          radiusMeters: true,
        },
      },
      shift: {
        select: {
          id: true,
          name: true,
          startTime: true,
          endTime: true,
          isOvernight: true,
          lateToleranceMinutes: true,
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { boundDeviceId, ...safeUser } = user;
  const effectiveShift = resolveEffectiveShiftTimes(
    user.shift,
    user.position?.workSchedules,
    new Date()
  );

  return NextResponse.json({
    user: {
      ...safeUser,
      hasBoundDevice: Boolean(boundDeviceId),
    },
    effectiveShift,
  });
}
