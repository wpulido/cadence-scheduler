"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Trash2, X } from "lucide-react";
import {
  SLOT_STEP_MINUTES,
  WORKDAY_END_MINUTES,
  WORKDAY_START_MINUTES,
  findSlotConflicts,
  formatMinutes,
  getAvailableStartSlots,
} from "@/lib/scheduling";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import {
  useCreateAppointment,
  useDeleteAppointment,
  useUpdateAppointment,
} from "@/hooks/useAppointments";
import type {
  Appointment,
  AppointmentStatus,
  AppointmentType,
  Clinician,
} from "@/types/scheduler";

interface AppointmentDrawerProps {
  clinicians: Clinician[];
  appointments: Appointment[];
}

const TIME_OPTIONS: number[] = [];
for (
  let m = WORKDAY_START_MINUTES;
  m <= WORKDAY_END_MINUTES - 30;
  m += SLOT_STEP_MINUTES
) {
  TIME_OPTIONS.push(m);
}

const DURATIONS = [30, 45, 60, 90];

export function AppointmentDrawer({
  clinicians,
  appointments,
}: AppointmentDrawerProps) {
  const drawer = useSchedulerStore((s) => s.drawer);
  const closeDrawer = useSchedulerStore((s) => s.closeDrawer);

  const createMutation = useCreateAppointment();
  const updateMutation = useUpdateAppointment();
  const deleteMutation = useDeleteAppointment();

  const [isMounted, setIsMounted] = useState(Boolean(drawer));
  const [isVisible, setIsVisible] = useState(false);

  const existing = useMemo(
    () =>
      drawer?.mode === "edit"
        ? appointments.find((a) => a.id === drawer.appointmentId)
        : undefined,
    [drawer, appointments]
  );

  // Smooth mount -> slide-in -> slide-out -> unmount lifecycle
  useEffect(() => {
    if (drawer) {
      setIsMounted(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    const timer = window.setTimeout(() => {
      setIsMounted(false);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [drawer]);

  const [clinicianId, setClinicianId] = useState(clinicians[0]?.id ?? "");
  const [patientName, setPatientName] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<AppointmentType>("consultation");
  const [status, setStatus] = useState<AppointmentStatus>("scheduled");
  const [date, setDate] = useState("");
  const [startMinutes, setStartMinutes] = useState(9 * 60);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!drawer) return;
    if (drawer.mode === "edit" && existing) {
      setClinicianId(existing.clinicianId);
      setPatientName(existing.patientName);
      setTitle(existing.title);
      setType(existing.type);
      setStatus(existing.status);
      setDate(existing.date);
      setStartMinutes(existing.startMinutes);
      setDurationMinutes(existing.durationMinutes);
      setNotes(existing.notes ?? "");
    } else {
      setClinicianId(drawer.clinicianId ?? clinicians[0]?.id ?? "");
      setPatientName("");
      setTitle("");
      setType("consultation");
      setStatus("scheduled");
      setDate(drawer.date ?? useSchedulerStore.getState().selectedDate);
      setStartMinutes(drawer.startMinutes ?? 9 * 60);
      setDurationMinutes(30);
      setNotes("");
    }
  }, [drawer, existing, clinicians]);

  const conflict = useMemo(() => {
    if (!drawer || !clinicianId || !date || status === "cancelled") {
      return { hasConflict: false, conflictingAppointments: [] };
    }
    return findSlotConflicts(appointments, {
      clinicianId,
      date,
      startMinutes,
      durationMinutes,
      excludeId: existing?.id,
    });
  }, [
    drawer,
    appointments,
    clinicianId,
    date,
    startMinutes,
    durationMinutes,
    status,
    existing?.id,
  ]);

  const suggestedSlots = useMemo(() => {
    if (!conflict.hasConflict || !clinicianId || !date) return [];
    return getAvailableStartSlots(
      appointments,
      clinicianId,
      date,
      durationMinutes,
      existing?.id
    ).slice(0, 4);
  }, [conflict.hasConflict, appointments, clinicianId, date, durationMinutes, existing?.id]);

  if (!isMounted) return null;

  const isEdit = drawer?.mode === "edit" && Boolean(existing);
  const canSubmit =
    Boolean(patientName.trim()) &&
    Boolean(title.trim()) &&
    Boolean(clinicianId) &&
    Boolean(date) &&
    !conflict.hasConflict;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (isEdit && existing) {
      updateMutation.mutate({
        id: existing.id,
        clinicianId,
        patientName: patientName.trim(),
        title: title.trim(),
        type,
        status,
        date,
        startMinutes,
        durationMinutes,
        notes: notes.trim() || undefined,
      });
    } else {
      createMutation.mutate({
        clinicianId,
        patientName: patientName.trim(),
        title: title.trim(),
        type,
        date,
        startMinutes,
        durationMinutes,
        notes: notes.trim() || undefined,
      });
    }
    closeDrawer();
  };

  const handleDelete = () => {
    if (!existing) return;
    deleteMutation.mutate(existing.id);
    closeDrawer();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="appointment-drawer-title"
      aria-hidden={!drawer}
      onClick={closeDrawer}
      className={`drawer-backdrop fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px] ${
        isVisible
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`drawer-panel flex h-full w-full max-w-md flex-col bg-white shadow-2xl ${
          isVisible ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3
              id="appointment-drawer-title"
              className="text-base font-bold text-slate-950"
            >
              {isEdit ? "Edit Appointment" : "New Appointment"}
            </h3>
            <p className="text-xs text-slate-500">
              Instant conflict checking &amp; optimistic TanStack Query sync
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close appointment drawer"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto p-5">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="patient-name"
                className="block text-xs font-semibold text-slate-700"
              >
                Patient Name
              </label>
              <input
                id="patient-name"
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g., Jordan Alvarez"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="visit-title"
                className="block text-xs font-semibold text-slate-700"
              >
                Visit Reason
              </label>
              <input
                id="visit-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Cardiology Follow-Up"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="clinician-select"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Clinician
                </label>
                <select
                  id="clinician-select"
                  value={clinicianId}
                  onChange={(e) => setClinicianId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {clinicians.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="visit-type"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Type
                </label>
                <select
                  id="visit-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as AppointmentType)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="consultation">Consultation</option>
                  <option value="follow-up">Follow-Up</option>
                  <option value="procedure">Procedure</option>
                  <option value="telehealth">Telehealth</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="visit-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Date
                </label>
                <input
                  id="visit-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="visit-start"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Start Time
                </label>
                <select
                  id="visit-start"
                  value={startMinutes}
                  onChange={(e) => setStartMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {TIME_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {formatMinutes(m)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="visit-duration"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Duration
                </label>
                <select
                  id="visit-duration"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  {DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} min
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isEdit && (
              <div>
                <label
                  htmlFor="visit-status"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Status
                </label>
                <select
                  id="visit-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="checked-in">Checked In</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            )}

            {/* Live Conflict Engine Status Banner */}
            {conflict.hasConflict ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
              >
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Conflict with{" "}
                    {conflict.conflictingAppointments[0]?.patientName} (
                    {formatMinutes(
                      conflict.conflictingAppointments[0]?.startMinutes ?? 540
                    )}
                    )
                  </span>
                </div>
                {suggestedSlots.length > 0 && (
                  <div className="mt-2.5">
                    <p className="text-[11px] text-rose-700">
                      Next available slots:
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {suggestedSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setStartMinutes(slot)}
                          className="rounded-lg border border-rose-200 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                        >
                          {formatMinutes(slot)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Slot available — zero scheduling conflicts</span>
              </div>
            )}

            <div>
              <label
                htmlFor="visit-notes"
                className="block text-xs font-semibold text-slate-700"
              >
                Clinical Notes (optional)
              </label>
              <textarea
                id="visit-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preparation details, lab results, or telehealth link..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
            {isEdit ? (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isEdit ? "Save Changes" : "Book Appointment"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
