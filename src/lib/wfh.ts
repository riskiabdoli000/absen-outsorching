import { toWibShiftedDate } from "@/lib/time";

export interface WfhDayOption {
  value: number; // 0=Minggu .. 6=Sabtu (sesuai Date.getUTCDay() WIB)
  shortLabel: string;
  label: string;
}

export const WFH_DAY_OPTIONS: WfhDayOption[] = [
  { value: 1, shortLabel: "Sen", label: "Senin" },
  { value: 2, shortLabel: "Sel", label: "Selasa" },
  { value: 3, shortLabel: "Rab", label: "Rabu" },
  { value: 4, shortLabel: "Kam", label: "Kamis" },
  { value: 5, shortLabel: "Jum", label: "Jumat" },
  { value: 6, shortLabel: "Sab", label: "Sabtu" },
  { value: 0, shortLabel: "Min", label: "Minggu" },
];

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function parseWfhDays(raw: string | null | undefined): number[] {
  if (!raw) return [];
  const set = new Set<number>();
  for (const token of raw.split(",")) {
    const n = Number(token.trim());
    if (Number.isInteger(n) && n >= 0 && n <= 6) {
      set.add(n);
    }
  }
  return DAY_ORDER.filter((d) => set.has(d));
}

export function serializeWfhDays(
  input: number[] | string | null | undefined
): string | null {
  if (input === null || input === undefined) return null;
  const arr = Array.isArray(input) ? input : parseWfhDays(input);
  const set = new Set(
    arr.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
  );
  const ordered = DAY_ORDER.filter((d) => set.has(d));
  return ordered.length > 0 ? ordered.join(",") : null;
}

export function isDayScheduledToday(
  daysStr: string | null | undefined,
  now: Date = new Date()
): boolean {
  const days = parseWfhDays(daysStr);
  if (days.length === 0) return false;
  const wib = toWibShiftedDate(now);
  const todayDow = wib.getUTCDay();
  return days.includes(todayDow);
}

export function isWfhScheduledToday(
  wfhDays: string | null | undefined,
  now: Date = new Date()
): boolean {
  return isDayScheduledToday(wfhDays, now);
}

export function isOffDayScheduledToday(
  offDays: string | null | undefined,
  now: Date = new Date()
): boolean {
  return isDayScheduledToday(offDays, now);
}

export function formatWfhDaysLabel(
  wfhDays: string | null | undefined
): string {
  const days = parseWfhDays(wfhDays);
  if (days.length === 0) return "Tidak Ada";
  const labelMap = new Map(WFH_DAY_OPTIONS.map((d) => [d.value, d.label]));
  return days.map((d) => labelMap.get(d) || "").filter(Boolean).join(", ");
}

export function getWibDayName(now: Date = new Date()): string {
  const wib = toWibShiftedDate(now);
  const dow = wib.getUTCDay();
  return WFH_DAY_OPTIONS.find((d) => d.value === dow)?.label ?? "";
}