import type { DayString } from "./types";

const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const withCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "$3,215" for whole dollars, "$980.50" when there are cents. */
export function formatMoney(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? whole.format(rounded) : withCents.format(rounded);
}

/** Money with an explicit sign, for differences: "+$325", "-$500", "$0". */
export function formatSignedMoney(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (rounded === 0) return formatMoney(0);
  return `${rounded > 0 ? "+" : "-"}${formatMoney(Math.abs(rounded))}`;
}

const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function toUtcDate(day: DayString): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2026-12-10" -> "Dec 10, 2026" */
export function formatDay(day: DayString | null | undefined): string {
  if (!day) return "—";
  const date = toUtcDate(day);
  return date ? dayFormat.format(date) : "—";
}

/** "2026-12" -> "Dec 2026" */
export function formatMonth(monthKey: string): string {
  const date = toUtcDate(`${monthKey}-01`);
  return date ? monthFormat.format(date) : monthKey;
}

export function monthKeyOf(day: DayString): string {
  return day.slice(0, 7);
}

export function addDays(day: DayString, days: number): DayString {
  const date = toUtcDate(day);
  if (!date) return day;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Today's calendar day in the visitor's own time zone. */
export function today(): DayString {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function isValidDay(day: string): boolean {
  const date = toUtcDate(day);
  return date !== null && date.toISOString().slice(0, 10) === day;
}
