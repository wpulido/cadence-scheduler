"use client";

import React from "react";
import { ArrowDown, ArrowUp, Clock, Plus } from "lucide-react";
import {
  SLOT_STEP_MINUTES,
  WORKDAY_END_MINUTES,
  WORKDAY_START_MINUTES,
  findSlotConflicts,
  formatMinutes,
  formatTimeRange,
  isWithinWorkday,
} from "@/lib/scheduling";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import { useUpdateAppointment } from "@/hooks/useAppointments";
import type { Appointment, Clinician } from "@/types/scheduler";

interface DayResourceGridProps {
  clinicians: Clinician[];
  appointments: Appointment[];
  allAppointments: Appointment[];
  date: string;
}

const PIXELS_PER_30_MIN = 52;

const ACCENT_CARD: Record<Clinician["accent"], string> = {
  indigo: "border-l-indigo-500 bg-indigo-50/75 hover:bg-indigo-50 text-indigo-950",
  emerald:
    "border-l-emerald-500 bg-emerald-50/75 hover:bg-emerald-50 text-emerald-950",
  amber: "border-l-amber-500 bg-amber-50/75 hover:bg-amber-50 text-amber-950",
  rose: "border-l-rose-500 bg-rose-50/75 hover:bg-rose-50 text-rose-950",
};

const STATUS_BADGE: Record<Appointment["status"], string> = {
  scheduled: "bg-white/90 text-slate-700 border-slate-200",
  "checked-in": "bg-emerald-100 text-emerald-800 border-emerald-200",
  completed: "bg-slate-200/80 text-slate-700 border-slate-300",
  cancelled: "bg-rose-100 text-rose-800 border-rose-200 line-through",
};

export function DayResourceGrid({
  clinicians,
  appointments,
  allAppointments,
  date,
}: DayResourceGridProps) {
  const openCreateDrawer = useSchedulerStore((s) => s.openCreateDrawer);
  const openEditDrawer = useSchedulerStore((s) => s.openEditDrawer);
  const pushToast = useSchedulerStore((s) => s.pushToast);
  const updateMutation = useUpdateAppointment();

  const slots: number[] = [];
  for (
    let m = WORKDAY_START_MINUTES;
    m < WORKDAY_END_MINUTES;
    m += SLOT_STEP_MINUTES
  ) {
    slots.push(m);
  }

  const totalHeight = slots.length * PIXELS_PER_30_MIN;

  const handleQuickShift = (
    e: React.MouseEvent,
    appt: Appointment,
    deltaMinutes: number
  ) => {
    e.stopPropagation();
    const nextStart = appt.startMinutes + deltaMinutes;

    if (!isWithinWorkday(nextStart, appt.durationMinutes)) {
      pushToast({
        variant: "error",
        title: "Outside clinic hours",
        description: "Appointments must stay between 8:00 AM and 6:00 PM.",
      });
      return;
    }

    const conflict = findSlotConflicts(allAppointments, {
      clinicianId: appt.clinicianId,
      date: appt.date,
      startMinutes: nextStart,
      durationMinutes: appt.durationMinutes,
      excludeId: appt.id,
    });

    if (conflict.hasConflict) {
      pushToast({
        variant: "error",
        title: "Slot conflict blocked",
        description: `Overlaps with ${conflict.conflictingAppointments[0]?.patientName ?? "another visit"}.`,
      });
      return;
    }

    updateMutation.mutate({
      id: appt.id,
      startMinutes: nextStart,
    });
  };

  return (
    <div className="overflow-x-auto bg-white">
      <div className="min-w-[840px]">
        {/* Sticky Clinician Column Headers */}
        <div
          className="grid border-b border-slate-200 bg-slate-50/90"
          style={{
            gridTemplateColumns: `80px repeat(${clinicians.length}, minmax(220px, 1fr))`,
          }}
        >
          <div className="flex items-center justify-center border-r border-slate-200 px-2 py-3 font-mono text-[11px] font-bold text-slate-600 uppercase">
            Time
          </div>
          {clinicians.map((doc) => {
            const count = appointments.filter(
              (a) => a.clinicianId === doc.id && a.date === date
            ).length;
            return (
              <div
                key={doc.id}
                className="flex items-center justify-between border-r border-slate-200 px-3 py-3 last:border-r-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-950">
                    {doc.name}
                  </p>
                  <p className="truncate text-xs font-medium text-slate-600">
                    {doc.specialty} · {doc.room}
                  </p>
                </div>
                <span className="ml-2 shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                  {count}
                </span>
              </div>
            );
          })}
        </div>

        {/* Time Grid + Positioned Appointments */}
        <div
          className="grid"
          style={{
            gridTemplateColumns: `80px repeat(${clinicians.length}, minmax(220px, 1fr))`,
          }}
        >
          {/* Left Time Axis */}
          <div className="border-r border-slate-200 bg-slate-50/40">
            {slots.map((minutes) => (
              <div
                key={minutes}
                style={{ height: PIXELS_PER_30_MIN }}
                className="flex items-start justify-end border-b border-slate-100 pr-2.5 pt-1 font-mono text-[11px] font-medium text-slate-500 tabular-nums"
              >
                {minutes % 60 === 0 ? formatMinutes(minutes) : ""}
              </div>
            ))}
          </div>

          {/* Clinician Lanes */}
          {clinicians.map((doc) => {
            const laneAppointments = appointments.filter(
              (a) => a.clinicianId === doc.id && a.date === date
            );

            return (
              <div
                key={doc.id}
                style={{ height: totalHeight }}
                className="relative border-r border-slate-200 last:border-r-0"
              >
                {/* Interactive Empty Slot Cells */}
                {slots.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() =>
                      openCreateDrawer({
                        clinicianId: doc.id,
                        date,
                        startMinutes: minutes,
                      })
                    }
                    aria-label={`Book ${doc.name} at ${formatMinutes(minutes)}`}
                    style={{ height: PIXELS_PER_30_MIN }}
                    className="group flex w-full items-center justify-center border-b border-slate-100 text-transparent transition-colors hover:bg-indigo-50/40 hover:text-indigo-500"
                  >
                    <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-medium opacity-0 transition-opacity group-hover:opacity-100">
                      <Plus className="h-3 w-3" />
                      {formatMinutes(minutes)}
                    </span>
                  </button>
                ))}

                {/* Positioned Appointment Cards */}
                {laneAppointments.map((appt) => {
                  const top =
                    ((appt.startMinutes - WORKDAY_START_MINUTES) /
                      SLOT_STEP_MINUTES) *
                    PIXELS_PER_30_MIN;
                  const height =
                    (appt.durationMinutes / SLOT_STEP_MINUTES) *
                      PIXELS_PER_30_MIN -
                    4;

                  return (
                    <div
                      key={appt.id}
                      onClick={() => openEditDrawer(appt.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openEditDrawer(appt.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      style={{ top: top + 2, height: Math.max(height, 44) }}
                      className={`group absolute inset-x-1.5 z-10 flex cursor-pointer flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 border-l-4 px-2.5 py-2 shadow-xs transition-all ${
                        ACCENT_CARD[doc.accent]
                      } ${appt.status === "cancelled" ? "opacity-55" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold leading-tight">
                            {appt.patientName}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] font-medium opacity-90">
                            {appt.title}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                            STATUS_BADGE[appt.status]
                          }`}
                        >
                          {appt.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[10px] font-semibold opacity-85 tabular-nums">
                          <Clock className="h-2.5 w-2.5 shrink-0" />
                          {formatTimeRange(appt.startMinutes, appt.durationMinutes)}
                        </span>

                        {/* Quick ±30m optimistic reschedule buttons */}
                        {appt.status !== "cancelled" && (
                          <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={(e) => handleQuickShift(e, appt, -30)}
                              title="Shift earlier by 30m"
                              aria-label={`Move ${appt.patientName} 30 minutes earlier`}
                              className="rounded bg-white/90 p-0.5 text-slate-700 shadow-2xs hover:bg-white hover:text-indigo-600"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleQuickShift(e, appt, 30)}
                              title="Shift later by 30m"
                              aria-label={`Move ${appt.patientName} 30 minutes later`}
                              className="rounded bg-white/90 p-0.5 text-slate-700 shadow-2xs hover:bg-white hover:text-indigo-600"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
