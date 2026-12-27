import { prisma } from "@/lib/prisma";
import { getResolvedHolidayMapForDates } from "@/lib/holiday-sync";
import {
  getTodayDateOnly,
  getWibDateString,
  getYesterdayDateOnly,
  parseDateOnly,
  toWibShiftedDate,
} from "@/lib/time";
import { parseWfhDays } from "@/lib/wfh";
import { resolveEffectiveShiftTimes } from "@/lib/work-schedule";
import {
  ensureVapidConfigured,
  getNotificationSettings,
  sendPushToSubscriptions,
} from "@/lib/web-push";

const globalForReminder = globalThis as unknown as {
  __pushReminderInterval?: ReturnType<typeof setInterval>;
  __pushReminderRunning?: boolean;
};

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export interface ReminderRunSummary {
  skipped?: boolean;
  reason?: string;
  checkInSent: number;
  checkOutSent: number;
  evaluatedUsers: number;
}

export async function runPushReminderCycle(
  now: Date = new Date()
): Promise<ReminderRunSummary> {
  if (!ensureVapidConfigured()) {
    return {
      skipped: true,
      reason: "VAPID keys belum dikonfigurasi.",
      checkInSent: 0,
      checkOutSent: 0,
      evaluatedUsers: 0,
    };
  }

  const setting = await getNotificationSettings();
  if (!setting.isEnabled) {
    return {
      skipped: true,
      reason: "Pengingat notifikasi dinonaktifkan di Admin.",
      checkInSent: 0,
      checkOutSent: 0,
      evaluatedUsers: 0,
    };
  }

  const wib = toWibShiftedDate(now);
  const currentWibMin = wib.getUTCHours() * 60 + wib.getUTCMinutes();
  const todayStr = getWibDateString(now);
  const todayDate = getTodayDateOnly(now);
  const yesterdayDate = getYesterdayDateOnly(now);
  const todayDow = parseDateOnly(todayStr).getUTCDay();
  const holidayMap = await getResolvedHolidayMapForDates([todayStr]);
  const isNationalHoliday = Boolean(holidayMap[todayStr]);

  const users = await prisma.user.findMany({
    where: {
      role: "OUTSOURCING",
      isActive: true,
      pushSubscriptions: { some: {} },
    },
    select: {
      id: true,
      name: true,
      position: {
        select: {
          name: true,
          offDays: true,
          workSchedules: {
            select: {
              dayOfWeek: true,
              mode: true,
              earlyOutMinutes: true,
              customStartTime: true,
              customEndTime: true,
            },
          },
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
      pushSubscriptions: {
        select: {
          id: true,
          endpoint: true,
          p256dh: true,
          auth: true,
        },
      },
      attendances: {
        where: {
          date: {
            in: [yesterdayDate, todayDate],
          },
        },
        include: {
          shift: {
            select: {
              id: true,
              name: true,
              startTime: true,
              endTime: true,
              isOvernight: true,
            },
          },
        },
      },
      leaveRequests: {
        where: {
          status: "APPROVED",
          startDate: { lte: todayDate },
          endDate: { gte: todayDate },
        },
        select: { id: true },
      },
      pushNotificationLogs: {
        where: {
          date: {
            in: [yesterdayDate, todayDate],
          },
        },
        select: {
          date: true,
          type: true,
        },
      },
    },
  });

  let checkInSent = 0;
  let checkOutSent = 0;

  for (const user of users) {
    if (user.pushSubscriptions.length === 0) continue;

    const todayAtt = user.attendances.find(
      (a) => a.date.getTime() === todayDate.getTime()
    );
    const yesterdayAtt = user.attendances.find(
      (a) => a.date.getTime() === yesterdayDate.getTime()
    );
    const hasApprovedLeaveToday = user.leaveRequests.length > 0;
    const positionOffDays = parseWfhDays(user.position?.offDays);
    const isSecurity = (user.position?.name ?? "")
      .toLowerCase()
      .includes("security");
    // Petugas Security rolling tetap masuk saat tanggal merah kecuali offDays diatur khusus
    const isHolidayToday = isSecurity
      ? positionOffDays.includes(todayDow)
      : isNationalHoliday || positionOffDays.includes(todayDow);

    const hasLog = (targetDate: Date, logType: string) =>
      user.pushNotificationLogs.some(
        (l) => l.date.getTime() === targetDate.getTime() && l.type === logType
      );

    const openToday =
      todayAtt &&
      todayAtt.checkInTime &&
      !todayAtt.checkOutTime &&
      (todayAtt.status === "HADIR" || todayAtt.status === "TERLAMBAT")
        ? todayAtt
        : null;
    const openYesterdayOvernight =
      !openToday &&
      yesterdayAtt &&
      yesterdayAtt.shift?.isOvernight &&
      yesterdayAtt.checkInTime &&
      !yesterdayAtt.checkOutTime &&
      (yesterdayAtt.status === "HADIR" ||
        yesterdayAtt.status === "TERLAMBAT")
        ? yesterdayAtt
        : null;

    // 1. Pengingat ABSEN MASUK (jangan kirim bila sedang berjalan shift malam dari kemarin)
    if (
      !isHolidayToday &&
      !todayAtt &&
      !openYesterdayOvernight &&
      !hasApprovedLeaveToday &&
      (isSecurity || user.shift)
    ) {
      const candidateShifts = isSecurity
        ? [
            {
              name: "Security Shift Pagi",
              startTime: "08:00",
              endTime: "20:00",
              isOvernight: false,
              lateToleranceMinutes: 30,
            },
            {
              name: "Security Shift Malam",
              startTime: "20:00",
              endTime: "08:00",
              isOvernight: true,
              lateToleranceMinutes: 30,
            },
          ]
        : user.shift
          ? [user.shift]
          : [];

      const effectiveCandidates = candidateShifts
        .map((s) =>
          resolveEffectiveShiftTimes(s, user.position?.workSchedules, now)
        )
        .filter((s): s is NonNullable<typeof s> => s !== null);

      if (!hasLog(todayDate, "CHECK_IN_REMINDER")) {
        const matchedShift = effectiveCandidates.find((s) => {
          const startMin = parseTimeToMinutes(s.startTime);
          const targetMin = startMin - setting.checkInMinutesBefore;
          return (
            currentWibMin >= targetMin &&
            currentWibMin <= startMin + s.lateToleranceMinutes
          );
        });

        if (matchedShift) {
          const leadText =
            setting.checkInMinutesBefore > 0
              ? `${setting.checkInMinutesBefore} menit lagi`
              : "sekarang";
          const res = await sendPushToSubscriptions(user.pushSubscriptions, {
            title: "Pengingat Absen Masuk — Kito Hadir",
            body: `Halo ${user.name}, ${matchedShift.name} dimulai pukul ${matchedShift.startTime} WIB (${leadText}). Segera lakukan absen masuk.`,
            url: "/m/absen",
            tag: `checkin-${todayStr}`,
          });

          if (res.sent > 0) {
            await prisma.pushNotificationLog
              .create({
                data: {
                  userId: user.id,
                  date: todayDate,
                  type: "CHECK_IN_REMINDER",
                },
              })
              .catch(() => {});
            checkInSent++;
          }
        }
      }
    }

    // 2. Pengingat ABSEN PULANG (jika sudah check-in namun belum check-out)
    if (setting.checkOutEnabled) {
      const openAtt = openToday || openYesterdayOvernight;
      const baseShift = openAtt?.shift ?? user.shift;
      const effectiveOutShift = openAtt
        ? resolveEffectiveShiftTimes(
            baseShift,
            user.position?.workSchedules,
            openAtt.date
          )
        : null;

      if (
        openAtt &&
        effectiveOutShift &&
        !hasLog(openAtt.date, "CHECK_OUT_REMINDER")
      ) {
        const endMin = parseTimeToMinutes(effectiveOutShift.endTime);
        const wibOffsetMs = 7 * 60 * 60 * 1000;
        const attMidnightUtcMs = openAtt.date.getTime() - wibOffsetMs;
        const overnightOffsetMs = effectiveOutShift.isOvernight
          ? 24 * 60 * 60 * 1000
          : 0;
        const shiftEndUtcMs =
          attMidnightUtcMs + overnightOffsetMs + endMin * 60 * 1000;
        const remindFromMs =
          shiftEndUtcMs - setting.checkOutMinutesBefore * 60 * 1000;
        const remindUntilMs = shiftEndUtcMs + 45 * 60 * 1000;
        const nowMs = now.getTime();

        if (nowMs >= remindFromMs && nowMs <= remindUntilMs) {
          const outText =
            setting.checkOutMinutesBefore > 0
              ? `${setting.checkOutMinutesBefore} menit lagi jam pulang (${effectiveOutShift.endTime} WIB)`
              : `jam pulang (${effectiveOutShift.endTime} WIB) telah tiba`;
          const res = await sendPushToSubscriptions(user.pushSubscriptions, {
            title: "Pengingat Absen Pulang — Kito Hadir",
            body: `Halo ${user.name}, ${outText}. Jangan lupa melakukan absen pulang.`,
            url: "/m/absen",
            tag: `checkout-${openAtt.date.toISOString().slice(0, 10)}`,
          });

          if (res.sent > 0) {
            await prisma.pushNotificationLog
              .create({
                data: {
                  userId: user.id,
                  date: openAtt.date,
                  type: "CHECK_OUT_REMINDER",
                },
              })
              .catch(() => {});
            checkOutSent++;
          }
        }
      }
    }
  }

  return {
    checkInSent,
    checkOutSent,
    evaluatedUsers: users.length,
  };
}

export function startPushReminderScheduler() {
  if (process.env.DISABLE_IN_APP_PUSH_SCHEDULER === "true") return;
  // Di mode cluster PM2, jalankan scheduler hanya pada worker utama (instance 0)
  if (process.env.NODE_APP_INSTANCE && process.env.NODE_APP_INSTANCE !== "0") {
    return;
  }
  if (globalForReminder.__pushReminderInterval) return;

  const tick = async () => {
    if (globalForReminder.__pushReminderRunning) return;
    globalForReminder.__pushReminderRunning = true;
    try {
      await runPushReminderCycle();
    } catch (err) {
      console.error("Push reminder scheduler error:", err);
    } finally {
      globalForReminder.__pushReminderRunning = false;
    }
  };

  // Cek awal 8 detik setelah server siap, lalu setiap 60 detik
  setTimeout(() => {
    tick().catch(() => {});
  }, 8000);

  globalForReminder.__pushReminderInterval = setInterval(() => {
    tick().catch(() => {});
  }, 60 * 1000);
}
