import { NextRequest, NextResponse } from "next/server";
import { getAppointmentsStore } from "@/lib/mockDb";
import { findSlotConflicts, isWithinWorkday } from "@/lib/scheduling";
import type { UpdateAppointmentInput } from "@/types/scheduler";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const simulateError = request.headers.get("x-simulate-error") === "true";
  const simulateLatency = Number(request.headers.get("x-simulate-latency") ?? "280");

  if (simulateLatency > 0) {
    await wait(Math.min(simulateLatency, 2500));
  }

  if (simulateError) {
    return NextResponse.json(
      { error: "Simulated server failure: rolled back optimistic update." },
      { status: 503 }
    );
  }

  const store = getAppointmentsStore();
  const idx = store.findIndex((item) => item.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Appointment not found." }, { status: 404 });
  }

  let patch: Partial<UpdateAppointmentInput>;
  try {
    patch = (await request.json()) as Partial<UpdateAppointmentInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const existing = store[idx]!;
  const candidate = {
    ...existing,
    ...patch,
    id: existing.id,
  };

  if (candidate.status !== "cancelled") {
    if (!isWithinWorkday(candidate.startMinutes, candidate.durationMinutes)) {
      return NextResponse.json(
        { error: "Appointment must fall within clinic hours (08:00 – 18:00)." },
        { status: 422 }
      );
    }

    const conflict = findSlotConflicts(store, {
      clinicianId: candidate.clinicianId,
      date: candidate.date,
      startMinutes: candidate.startMinutes,
      durationMinutes: candidate.durationMinutes,
      excludeId: existing.id,
    });

    if (conflict.hasConflict) {
      return NextResponse.json(
        {
          error: "Reschedule rejected: time slot conflicts with an existing appointment.",
          conflicts: conflict.conflictingAppointments,
        },
        { status: 409 }
      );
    }
  }

  store[idx] = candidate;
  return NextResponse.json({ appointment: candidate });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const simulateError = request.headers.get("x-simulate-error") === "true";
  if (simulateError) {
    return NextResponse.json(
      { error: "Simulated server failure: delete rolled back." },
      { status: 503 }
    );
  }

  const store = getAppointmentsStore();
  const idx = store.findIndex((item) => item.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Appointment not found." }, { status: 404 });
  }

  store.splice(idx, 1);
  return NextResponse.json({ deletedId: id });
}
