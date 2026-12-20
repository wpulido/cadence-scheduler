import { CLINICIANS, createSeedAppointments } from "@/lib/mockDb";
import { findSlotConflicts, isWithinWorkday } from "@/lib/scheduling";
import type {
  Appointment,
  Clinician,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from "@/types/scheduler";

export const STORAGE_KEY = "cadence:appointments:v1";

export interface SchedulePayload {
  clinicians: Clinician[];
  appointments: Appointment[];
}

export interface RepositoryOptions {
  simulateError?: boolean;
  latencyMs?: number;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function readStoredAppointments(): Appointment[] {
  if (typeof window === "undefined") {
    return createSeedAppointments();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedAppointments();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed as Appointment[];
    }
  } catch {
    // Fallback to clean seed if storage is unavailable or corrupted
  }
  return createSeedAppointments();
}

function writeStoredAppointments(appointments: Appointment[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
  } catch {
    // Ignore quota / privacy mode write errors
  }
}

export const scheduleRepository = {
  async fetchSchedule(latencyMs = 120): Promise<SchedulePayload> {
    if (latencyMs > 0) await wait(latencyMs);
    return {
      clinicians: CLINICIANS,
      appointments: readStoredAppointments(),
    };
  },

  async createAppointment(
    input: CreateAppointmentInput,
    options: RepositoryOptions = {}
  ): Promise<Appointment> {
    const { simulateError = false, latencyMs = 260 } = options;
    if (latencyMs > 0) await wait(latencyMs);

    if (simulateError) {
      throw new Error(
        "Simulated 503 failure: appointment creation rolled back."
      );
    }

    if (!input.patientName.trim() || !input.title.trim()) {
      throw new Error("Patient name and visit reason are required.");
    }

    if (!isWithinWorkday(input.startMinutes, input.durationMinutes)) {
      throw new Error(
        "Appointment must fall within clinic hours (08:00 – 18:00)."
      );
    }

    const current = readStoredAppointments();
    const conflict = findSlotConflicts(current, {
      clinicianId: input.clinicianId,
      date: input.date,
      startMinutes: input.startMinutes,
      durationMinutes: input.durationMinutes,
    });

    if (conflict.hasConflict) {
      throw new Error(
        "Scheduling conflict detected for this clinician and time slot."
      );
    }

    const created: Appointment = {
      id: `apt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clinicianId: input.clinicianId,
      patientName: input.patientName.trim(),
      title: input.title.trim(),
      type: input.type,
      status: "scheduled",
      date: input.date,
      startMinutes: input.startMinutes,
      durationMinutes: input.durationMinutes,
      notes: input.notes?.trim() || undefined,
    };

    writeStoredAppointments([...current, created]);
    return created;
  },

  async updateAppointment(
    input: UpdateAppointmentInput,
    options: RepositoryOptions = {}
  ): Promise<Appointment> {
    const { simulateError = false, latencyMs = 260 } = options;
    if (latencyMs > 0) await wait(latencyMs);

    if (simulateError) {
      throw new Error(
        "Simulated 503 failure: optimistic schedule update rolled back."
      );
    }

    const current = readStoredAppointments();
    const idx = current.findIndex((item) => item.id === input.id);
    if (idx === -1) {
      throw new Error("Appointment not found.");
    }

    const existing = current[idx]!;
    const candidate: Appointment = {
      ...existing,
      ...input,
      id: existing.id,
    };

    if (candidate.status !== "cancelled") {
      if (!isWithinWorkday(candidate.startMinutes, candidate.durationMinutes)) {
        throw new Error(
          "Appointment must fall within clinic hours (08:00 – 18:00)."
        );
      }

      const conflict = findSlotConflicts(current, {
        clinicianId: candidate.clinicianId,
        date: candidate.date,
        startMinutes: candidate.startMinutes,
        durationMinutes: candidate.durationMinutes,
        excludeId: existing.id,
      });

      if (conflict.hasConflict) {
        throw new Error(
          "Reschedule rejected: time slot conflicts with an existing appointment."
        );
      }
    }

    const next = [...current];
    next[idx] = candidate;
    writeStoredAppointments(next);
    return candidate;
  },

  async deleteAppointment(
    id: string,
    options: RepositoryOptions = {}
  ): Promise<string> {
    const { simulateError = false, latencyMs = 220 } = options;
    if (latencyMs > 0) await wait(latencyMs);

    if (simulateError) {
      throw new Error("Simulated 503 failure: delete rolled back.");
    }

    const current = readStoredAppointments();
    const exists = current.some((item) => item.id === id);
    if (!exists) {
      throw new Error("Appointment not found.");
    }

    writeStoredAppointments(current.filter((item) => item.id !== id));
    return id;
  },

  async resetDemoData(latencyMs = 150): Promise<SchedulePayload> {
    if (latencyMs > 0) await wait(latencyMs);
    const seeded = createSeedAppointments();
    writeStoredAppointments(seeded);
    return {
      clinicians: CLINICIANS,
      appointments: seeded,
    };
  },
};
