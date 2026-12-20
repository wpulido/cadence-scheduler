"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Trash2, X } from "lucide-react";
import {
  SLOT_STEP_MINUTES,
  WORKDAY_END_MINUTES,
  WORKDAY_START_MINUTES,
  findSlotConflicts,
  formatMinutes,
  formatTimeRange,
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

  const openerRef = useRef<HTMLElement | null>(null);
  const patientInputRef = useRef<HTMLInputElement | null>(null);
  const wasOpenRef = useRef(Boolean(drawer));

  const existing = useMemo(
    () =>
      drawer?.mode === "edit"
        ? appointments.find((a) => a.id === drawer.appointmentId)
        : undefined,
    [drawer, appointments]
  );

  // Smooth mount -> slide-in -> slide-out -> unmount lifecycle + focus restoration
  useEffect(() => {
    if (drawer) {
      if (!wasOpenRef.current && typeof document !== "undefined") {
        openerRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
      }
      wasOpenRef.current = true;
      setIsMounted(true);

      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
          patientInputRef.current?.focus();
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const target = openerRef.current;
      openerRef.current = null;
      if (target && target.isConnected) {
        requestAnimationFrame(() => target.focus());
      }
    }

    const timer = window.setTimeout(() => {
      setIsMounted(false);
    }, 360);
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
  }, [
    conflict.hasConflict,
    appointments,
    clinicianId,
    date,
    durationMinutes,
    existing?.id,
  ]);

  const clinicianById = useMemo(
    () => new Map(clinicians.map((c) => [c.id, c])),
    [clinicians]
  );

  if (!isMounted) return null;

  const isEdit = drawer?.mode === "edit" && Boolean(existing);
  const hasSlotMove =
    isEdit &&
    existing &&
    (existing.clinicianId !== clinicianId ||
      existing.date !== date ||
      existing.startMinutes !== startMinutes ||
      existing.durationMinutes !== durationMinutes);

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

  const primaryConflict = conflict.conflictingAppointments[0];
  const prevClinicianName = existing
    ? clinicianById.get(existing.clinicianId)?.name ?? "Clinician"
    : "";
  const nextClinicianName =
    clinicianById.get(clinicianId)?.name ?? "Clinician";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="appointment-drawer-title"
      aria-hidden={!drawer}
      onClick={closeDrawer}
      className={`drawer-backdrop fixed inset-0 z-50 flex justify-end bg-[#171b20]/40 ${
        isVisible
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-open={isVisible}
        className="drawer-panel flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4">
          <div>
            <h2
              id="appointment-drawer-title"
              className="ts-title text-lg text-[var(--text-primary)]"
            >
              {isEdit ? "Edit Appointment" : "New Appointment"}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              Checks clinician availability before saving
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close appointment drawer"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-y-auto p-5"
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="patient-name"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Patient Name
              </label>
              <input
                ref={patientInputRef}
                id="patient-name"
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g., Jordan Alvarez"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="visit-title"
                className="block text-sm font-medium text-[var(--text-primary)]"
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
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="clinician-select"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Clinician
                </label>
                <select
                  id="clinician-select"
                  value={clinicianId}
                  onChange={(e) => setClinicianId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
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
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Type
                </label>
                <select
                  id="visit-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as AppointmentType)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="consultation">Consultation</option>
                  <option value="follow-up">Follow-Up</option>
                  <option value="procedure">Procedure</option>
                  <option value="telehealth">Telehealth</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="visit-date"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Date
                </label>
                <input
                  id="visit-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-2.5 py-2 text-sm text-[var(--text-primary)] tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="visit-start"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Start Time
                </label>
                <select
                  id="visit-start"
                  value={startMinutes}
                  onChange={(e) => setStartMinutes(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-2.5 py-2 text-sm text-[var(--text-primary)] tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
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
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Duration
                </label>
                <select
                  id="visit-duration"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-2.5 py-2 text-sm text-[var(--text-primary)] tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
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
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Status
                </label>
                <select
                  id="visit-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as AppointmentStatus)
                  }
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="checked-in">Checked in</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            )}

            {/* Move effect preview: shows freed slot and filled slot before confirmation */}
            {hasSlotMove && existing && (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-axis)] px-3.5 py-3 text-sm tabular-nums">
                <p className="font-medium text-[var(--text-primary)]">
                  Move summary
                </p>
                <dl className="mt-1.5 space-y-1 text-xs text-[var(--text-secondary)]">
                  <div className="flex gap-2">
                    <dt className="w-11 shrink-0 font-medium text-[var(--text-muted)]">
                      Frees
                    </dt>
                    <dd>
                      {prevClinicianName} ·{" "}
                      {formatTimeRange(
                        existing.startMinutes,
                        existing.durationMinutes
                      )}
                      {existing.date !== date ? ` (${existing.date})` : ""}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-11 shrink-0 font-medium text-[var(--text-muted)]">
                      Fills
                    </dt>
                    <dd className="font-medium text-[var(--text-primary)]">
                      {nextClinicianName} ·{" "}
                      {formatTimeRange(startMinutes, durationMinutes)}
                      {existing.date !== date ? ` (${date})` : ""}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {/* Live Conflict Engine Status Banner (texture + text) */}
            {conflict.hasConflict ? (
              <div
                role="alert"
                className="ts-conflict-hatch rounded-lg border p-3.5 text-sm"
              >
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Conflict with {primaryConflict?.patientName} (
                    {formatTimeRange(
                      primaryConflict?.startMinutes ?? 540,
                      primaryConflict?.durationMinutes ?? 30
                    )}
                    )
                  </span>
                </div>
                {suggestedSlots.length > 0 && (
                  <div className="mt-2.5">
                    <p className="text-xs font-medium">Next available slots:</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {suggestedSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setStartMinutes(slot)}
                          className="rounded-md border border-[var(--conflict-border)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--conflict-ink)] tabular-nums hover:bg-[var(--conflict-bg)]"
                        >
                          {formatMinutes(slot)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-ok-ink)]">
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>Slot available — zero scheduling conflicts</span>
              </div>
            )}

            <div>
              <label
                htmlFor="visit-notes"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Clinical Notes (optional)
              </label>
              <textarea
                id="visit-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preparation details, lab results, or telehealth link..."
                className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
            {isEdit ? (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--conflict-border)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm font-medium text-[var(--conflict-ink)] hover:bg-[var(--conflict-bg)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="ts-button"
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
