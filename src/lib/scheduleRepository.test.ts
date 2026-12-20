import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEY, scheduleRepository } from "@/lib/scheduleRepository";

describe("scheduleRepository (localStorage persistence & rollback safety)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("seeds initial appointments on first fetch and persists across calls", async () => {
    const first = await scheduleRepository.fetchSchedule(0);
    expect(first.appointments.length).toBeGreaterThan(0);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    const created = await scheduleRepository.createAppointment(
      {
        clinicianId: "doc-elena",
        patientName: "Test Patient",
        title: "Routine Check",
        type: "consultation",
        date: "2027-06-15",
        startMinutes: 9 * 60,
        durationMinutes: 30,
      },
      { latencyMs: 0 }
    );

    const second = await scheduleRepository.fetchSchedule(0);
    expect(second.appointments.some((a) => a.id === created.id)).toBe(true);
  });

  it("rejects without mutating stored data when simulateError is enabled", async () => {
    const initial = await scheduleRepository.fetchSchedule(0);

    await expect(
      scheduleRepository.createAppointment(
        {
          clinicianId: "doc-elena",
          patientName: "Should Rollback",
          title: "Simulated Failure Visit",
          type: "telehealth",
          date: "2027-06-15",
          startMinutes: 10 * 60,
          durationMinutes: 30,
        },
        { simulateError: true, latencyMs: 0 }
      )
    ).rejects.toThrow(/Simulated 503/i);

    const after = await scheduleRepository.fetchSchedule(0);
    expect(after.appointments).toHaveLength(initial.appointments.length);
  });

  it("restores clean seed dataset on resetDemoData", async () => {
    const initial = await scheduleRepository.fetchSchedule(0);
    const firstId = initial.appointments[0]!.id;

    await scheduleRepository.deleteAppointment(firstId, { latencyMs: 0 });
    const afterDelete = await scheduleRepository.fetchSchedule(0);
    expect(afterDelete.appointments).toHaveLength(initial.appointments.length - 1);

    const reset = await scheduleRepository.resetDemoData(0);
    expect(reset.appointments).toHaveLength(initial.appointments.length);
  });
});
