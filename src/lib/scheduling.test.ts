import { describe, expect, it } from "vitest";
import {
  findSlotConflicts,
  formatMinutes,
  formatTimeRange,
  getAvailableStartSlots,
  getWorkWeekDates,
  intervalsOverlap,
  isWithinWorkday,
} from "@/lib/scheduling";
import type { Appointment } from "@/types/scheduler";

const SAMPLE_APPOINTMENTS: Appointment[] = [
  {
    id: "a1",
    clinicianId: "doc-elena",
    patientName: "Camila Herrera",
    title: "Annual Physical",
    type: "consultation",
    status: "scheduled",
    date: "2027-01-12",
    startMinutes: 9 * 60, // 09:00 - 10:00
    durationMinutes: 60,
  },
  {
    id: "a2",
    clinicianId: "doc-elena",
    patientName: "Cancelled Patient",
    title: "Cancelled Visit",
    type: "follow-up",
    status: "cancelled",
    date: "2027-01-12",
    startMinutes: 10 * 60, // 10:00 - 10:30 (cancelled)
    durationMinutes: 30,
  },
  {
    id: "a3",
    clinicianId: "doc-marcus",
    patientName: "Robert Alvarez",
    title: "ECG Review",
    type: "procedure",
    status: "checked-in",
    date: "2027-01-12",
    startMinutes: 9 * 60, // Same time, different clinician
    durationMinutes: 60,
  },
];

describe("intervalsOverlap", () => {
  it("detects overlapping intervals", () => {
    expect(intervalsOverlap(540, 60, 570, 30)).toBe(true);
    expect(intervalsOverlap(540, 60, 540, 60)).toBe(true);
    expect(intervalsOverlap(540, 90, 570, 30)).toBe(true);
  });

  it("allows back-to-back intervals without false positives", () => {
    expect(intervalsOverlap(540, 30, 570, 30)).toBe(false);
    expect(intervalsOverlap(570, 30, 540, 30)).toBe(false);
  });

  it("returns false for zero or negative duration", () => {
    expect(intervalsOverlap(540, 0, 540, 30)).toBe(false);
    expect(intervalsOverlap(540, 30, 540, -15)).toBe(false);
  });
});

describe("findSlotConflicts", () => {
  it("detects overlap for the same clinician and date", () => {
    const result = findSlotConflicts(SAMPLE_APPOINTMENTS, {
      clinicianId: "doc-elena",
      date: "2027-01-12",
      startMinutes: 9 * 60 + 30,
      durationMinutes: 30,
    });
    expect(result.hasConflict).toBe(true);
    expect(result.conflictingAppointments).toHaveLength(1);
    expect(result.conflictingAppointments[0]?.id).toBe("a1");
  });

  it("ignores cancelled appointments", () => {
    const result = findSlotConflicts(SAMPLE_APPOINTMENTS, {
      clinicianId: "doc-elena",
      date: "2027-01-12",
      startMinutes: 10 * 60,
      durationMinutes: 30,
    });
    expect(result.hasConflict).toBe(false);
  });

  it("excludes self when rescheduling an existing appointment", () => {
    const result = findSlotConflicts(SAMPLE_APPOINTMENTS, {
      clinicianId: "doc-elena",
      date: "2027-01-12",
      startMinutes: 9 * 60 + 30,
      durationMinutes: 30,
      excludeId: "a1",
    });
    expect(result.hasConflict).toBe(false);
  });

  it("does not flag appointments belonging to another clinician", () => {
    const result = findSlotConflicts(SAMPLE_APPOINTMENTS, {
      clinicianId: "doc-sofia",
      date: "2027-01-12",
      startMinutes: 9 * 60,
      durationMinutes: 60,
    });
    expect(result.hasConflict).toBe(false);
  });
});

describe("isWithinWorkday & getAvailableStartSlots", () => {
  it("validates 08:00–18:00 clinic boundaries", () => {
    expect(isWithinWorkday(8 * 60, 60)).toBe(true);
    expect(isWithinWorkday(17 * 60 + 30, 30)).toBe(true);
    expect(isWithinWorkday(7 * 60 + 30, 30)).toBe(false);
    expect(isWithinWorkday(17 * 60 + 30, 60)).toBe(false);
  });

  it("omits occupied slots and slots that would overflow into occupied time", () => {
    const open60 = getAvailableStartSlots(
      SAMPLE_APPOINTMENTS,
      "doc-elena",
      "2027-01-12",
      60
    );
    expect(open60).toContain(8 * 60); // 08:00 - 09:00 fits right before a1
    expect(open60).not.toContain(8 * 60 + 30); // 08:30 - 09:30 overlaps a1
    expect(open60).not.toContain(9 * 60);
    expect(open60).toContain(10 * 60); // 10:00 - 11:00 allowed (a2 is cancelled)
  });
});

describe("formatting & week helpers", () => {
  it("formats minutes and ranges cleanly", () => {
    expect(formatMinutes(8 * 60)).toBe("8:00 AM");
    expect(formatMinutes(12 * 60 + 30)).toBe("12:30 PM");
    expect(formatTimeRange(9 * 60, 45)).toBe("9:00 AM – 9:45 AM");
  });

  it("returns 5 Mon–Fri ISO dates for a mid-week date", () => {
    const week = getWorkWeekDates("2027-01-13"); // Wednesday
    expect(week).toEqual([
      "2027-01-11",
      "2027-01-12",
      "2027-01-13",
      "2027-01-14",
      "2027-01-15",
    ]);
  });
});
