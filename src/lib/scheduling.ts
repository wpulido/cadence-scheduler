import type { Appointment, ConflictResult } from "@/types/scheduler";

export const WORKDAY_START_MINUTES = 8 * 60; // 08:00
export const WORKDAY_END_MINUTES = 18 * 60; // 18:00
export const SLOT_STEP_MINUTES = 30;

/**
 * Pure interval overlap check: [startA, endA) overlaps [startB, endB)
 * Back-to-back appointments (e.g., 09:00-09:30 and 09:30-10:00) do NOT overlap.
 */
export function intervalsOverlap(
  startA: number,
  durationA: number,
  startB: number,
  durationB: number
): boolean {
  if (durationA <= 0 || durationB <= 0) return false;
  const endA = startA + durationA;
  const endB = startB + durationB;
  return startA < endB && startB < endA;
}

/**
 * Finds all active (non-cancelled) appointments for the same clinician & date
 * that conflict with the candidate slot.
 * Time complexity: O(n) over appointments in the cache.
 */
export function findSlotConflicts(
  appointments: Appointment[],
  candidate: {
    clinicianId: string;
    date: string;
    startMinutes: number;
    durationMinutes: number;
    excludeId?: string;
  }
): ConflictResult {
  const conflicts = appointments.filter((appt) => {
    if (appt.status === "cancelled") return false;
    if (candidate.excludeId && appt.id === candidate.excludeId) return false;
    if (appt.clinicianId !== candidate.clinicianId) return false;
    if (appt.date !== candidate.date) return false;

    return intervalsOverlap(
      candidate.startMinutes,
      candidate.durationMinutes,
      appt.startMinutes,
      appt.durationMinutes
    );
  });

  return {
    hasConflict: conflicts.length > 0,
    conflictingAppointments: conflicts,
  };
}

/**
 * Validates that a slot fits within clinic working hours (08:00 - 18:00).
 */
export function isWithinWorkday(
  startMinutes: number,
  durationMinutes: number
): boolean {
  return (
    durationMinutes > 0 &&
    startMinutes >= WORKDAY_START_MINUTES &&
    startMinutes + durationMinutes <= WORKDAY_END_MINUTES
  );
}

/**
 * Returns all conflict-free 30-minute start times for a clinician on a given date.
 */
export function getAvailableStartSlots(
  appointments: Appointment[],
  clinicianId: string,
  date: string,
  durationMinutes: number,
  excludeId?: string
): number[] {
  const slots: number[] = [];
  for (
    let start = WORKDAY_START_MINUTES;
    start + durationMinutes <= WORKDAY_END_MINUTES;
    start += SLOT_STEP_MINUTES
  ) {
    const { hasConflict } = findSlotConflicts(appointments, {
      clinicianId,
      date,
      startMinutes: start,
      durationMinutes,
      excludeId,
    });
    if (!hasConflict) {
      slots.push(start);
    }
  }
  return slots;
}

/**
 * Formats minutes from midnight into "09:30 AM" / "02:00 PM".
 */
export function formatMinutes(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, minutes));
  const hours24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${mins.toString().padStart(2, "0")} ${period}`;
}

export function formatTimeRange(
  startMinutes: number,
  durationMinutes: number
): string {
  return `${formatMinutes(startMinutes)} – ${formatMinutes(
    startMinutes + durationMinutes
  )}`;
}

/**
 * Date utilities using local YYYY-MM-DD strings to avoid UTC off-by-one drift.
 */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const parts = iso.split("-").map(Number);
  return new Date(parts[0] ?? 2026, (parts[1] ?? 1) - 1, parts[2] ?? 1);
}

export function addDays(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

/**
 * Returns the 5 business days (Mon–Fri) for the week containing `isoDate`.
 */
export function getWorkWeekDates(isoDate: string): string[] {
  const d = parseIsoDate(isoDate);
  const day = d.getDay(); // 0 Sun .. 6 Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);

  return Array.from({ length: 5 }, (_, i) => {
    const current = new Date(monday);
    current.setDate(monday.getDate() + i);
    return toIsoDate(current);
  });
}

export function formatDayHeading(isoDate: string): {
  weekday: string;
  dayNum: string;
  month: string;
} {
  const d = parseIsoDate(isoDate);
  return {
    weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
    dayNum: String(d.getDate()),
    month: d.toLocaleDateString("en-US", { month: "short" }),
  };
}
