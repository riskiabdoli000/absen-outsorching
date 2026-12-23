import { parseDateOnly, toWibShiftedDate } from "@/lib/time";
import { WFH_DAY_OPTIONS } from "@/lib/wfh";

export type WorkScheduleMode = "EARLY_OUT" | "CUSTOM_TIME";

export interface PositionWorkScheduleRule {
  id?: number;
  dayOfWeek: number;
  mode: string;
  earlyOutMinutes: number | null;
  customStartTime: string | null;
  customEndTime: string | null;
  notes?: string | null;
}

export interface ShiftLike {
  id?: number;
  name: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  lateToleranceMinutes?: number;
}

export interface EffectiveShiftResult {
  id?: number;
  name: string;
  startTime: string;
  endTime: string;
  baseStartTime: string;
  baseEndTime: string;
  isOvernight: boolean;
  lateToleranceMinutes: number;
  isCustomSchedule: boolean;
  dayOfWeek: number;
  dayName: string;
  rule: PositionWorkScheduleRule | null;
  ruleSummary: string | null;
}

export function parseHHMMToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getDayNameId(dayOfWeek: number): string {
  return WFH_DAY_OPTIONS.find((d) => d.value === dayOfWeek)?.label ?? "";
}

export function getWibDayOfWeek(target: Date | string = new Date()): number {
  if (typeof target === "string") {
    const parsed = parseDateOnly(target);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getUTCDay();
  }
  return toWibShiftedDate(target).getUTCDay();
}

export function formatWorkScheduleSummary(
  rule: PositionWorkScheduleRule
): string {
  if (rule.mode === "EARLY_OUT" && rule.earlyOutMinutes && rule.earlyOutMinutes > 0) {
    return `Pulang -${rule.earlyOutMinutes} mnt`;
  }
  if (rule.customStartTime && rule.customEndTime) {
    return `${rule.customStartTime} - ${rule.customEndTime}`;
  }
  if (rule.customStartTime) {
    return `Masuk ${rule.customStartTime}`;
  }
  if (rule.customEndTime) {
    return `Pulang ${rule.customEndTime}`;
  }
  return "Jam Khusus";
}

/**
 * Menghitung jam masuk & pulang efektif sebuah shift untuk jabatan dan tanggal WIB tertentu.
 */
export function resolveEffectiveShiftTimes(
  shift: ShiftLike | null | undefined,
  schedules: PositionWorkScheduleRule[] | null | undefined,
  targetDate: Date | string = new Date()
): EffectiveShiftResult | null {
  if (!shift) return null;

  const dayOfWeek = getWibDayOfWeek(targetDate);
  const dayName = getDayNameId(dayOfWeek);
  const rule =
    schedules?.find((s) => s.dayOfWeek === dayOfWeek) ?? null;

  const baseStartMin = parseHHMMToMinutes(shift.startTime);
  const rawBaseEndMin = parseHHMMToMinutes(shift.endTime);
  const baseEndTotal =
    shift.isOvernight || rawBaseEndMin <= baseStartMin
      ? rawBaseEndMin + 1440
      : rawBaseEndMin;

  let effectiveStartTime = shift.startTime;
  let effectiveEndTime = shift.endTime;
  let isOvernight = shift.isOvernight;
  let isCustomSchedule = false;
  let ruleSummary: string | null = null;

  if (rule) {
    if (
      rule.mode === "EARLY_OUT" &&
      rule.earlyOutMinutes !== null &&
      rule.earlyOutMinutes > 0
    ) {
      const adjustedEndTotal = Math.max(
        baseStartMin + 1,
        baseEndTotal - rule.earlyOutMinutes
      );
      effectiveEndTime = formatMinutesToHHMM(adjustedEndTotal);
      isOvernight = adjustedEndTotal >= 1440;
      isCustomSchedule = true;
      ruleSummary = `Jadwal ${dayName}: Pulang lebih cepat ${rule.earlyOutMinutes} mnt (${effectiveEndTime} WIB)`;
    } else if (
      rule.mode === "CUSTOM_TIME" &&
      (rule.customStartTime || rule.customEndTime)
    ) {
      effectiveStartTime = rule.customStartTime || shift.startTime;
      effectiveEndTime = rule.customEndTime || shift.endTime;
      const newStartMin = parseHHMMToMinutes(effectiveStartTime);
      const newEndMin = parseHHMMToMinutes(effectiveEndTime);
      isOvernight = shift.isOvernight || newEndMin <= newStartMin;
      isCustomSchedule =
        effectiveStartTime !== shift.startTime ||
        effectiveEndTime !== shift.endTime;
      if (isCustomSchedule) {
        ruleSummary = `Jadwal Khusus ${dayName}: ${effectiveStartTime} - ${effectiveEndTime} WIB`;
      }
    }
  }

  return {
    id: shift.id,
    name: shift.name,
    startTime: effectiveStartTime,
    endTime: effectiveEndTime,
    baseStartTime: shift.startTime,
    baseEndTime: shift.endTime,
    isOvernight,
    lateToleranceMinutes: shift.lateToleranceMinutes ?? 30,
    isCustomSchedule,
    dayOfWeek,
    dayName,
    rule,
    ruleSummary,
  };
}
