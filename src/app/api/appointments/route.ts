import { NextRequest, NextResponse } from "next/server";
import { CLINICIANS, getAppointmentsStore } from "@/lib/mockDb";
import { findSlotConflicts, isWithinWorkday } from "@/lib/scheduling";
import type { Appointment, CreateAppointmentInput } from "@/types/scheduler";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET() {
  const appointments = getAppointmentsStore();
  return NextResponse.json({
    clinicians: CLINICIANS,
    appointments,
  });
}

export async function POST(request: NextRequest) {
  const simulateError = request.headers.get("x-simulate-error") === "true";
  const simulateLatency = Number(request.headers.get("x-simulate-latency") ?? "280");

  if (simulateLatency > 0) {
    await wait(Math.min(simulateLatency, 2500));
  }

  if (simulateError) {
    return NextResponse.json(
      { error: "Simulated server failure: appointment could not be saved." },
      { status: 503 }
    );
  }

  let body: Partial<CreateAppointmentInput>;
  try {
    body = (await request.json()) as Partial<CreateAppointmentInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (
    !body.clinicianId ||
    !body.patientName?.trim() ||
    !body.title?.trim() ||
    !body.date ||
    typeof body.startMinutes !== "number" ||
    typeof body.durationMinutes !== "number"
  ) {
    return NextResponse.json(
      { error: "Missing required appointment fields." },
      { status: 400 }
    );
  }

  if (!isWithinWorkday(body.startMinutes, body.durationMinutes)) {
    return NextResponse.json(
      { error: "Appointment must fall within clinic hours (08:00 – 18:00)." },
      { status: 422 }
    );
  }

  const store = getAppointmentsStore();
  const conflict = findSlotConflicts(store, {
    clinicianId: body.clinicianId,
    date: body.date,
    startMinutes: body.startMinutes,
    durationMinutes: body.durationMinutes,
  });

  if (conflict.hasConflict) {
    return NextResponse.json(
      {
        error: "Scheduling conflict detected for this clinician and time slot.",
        conflicts: conflict.conflictingAppointments,
      },
      { status: 409 }
    );
  }

  const created: Appointment = {
    id: `apt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    clinicianId: body.clinicianId,
    patientName: body.patientName.trim(),
    title: body.title.trim(),
    type: body.type ?? "consultation",
    status: "scheduled",
    date: body.date,
    startMinutes: body.startMinutes,
    durationMinutes: body.durationMinutes,
    notes: body.notes?.trim() || undefined,
  };

  store.push(created);
  return NextResponse.json({ appointment: created }, { status: 201 });
}
