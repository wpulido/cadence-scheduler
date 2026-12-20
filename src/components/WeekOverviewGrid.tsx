"use client";

import React from "react";
import { Plus } from "lucide-react";
import {
  formatDayHeading,
  formatMinutes,
  getWorkWeekDates,
  toIsoDate,
} from "@/lib/scheduling";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import { CLINICIAN_SWATCH } from "@/components/SchedulerToolbar";
import type { Appointment, Clinician } from "@/types/scheduler";

interface WeekOverviewGridProps {
  clinicians: Clinician[];
  appointments: Appointment[];
  selectedDate: string;
}

const STATUS_LABEL: Record<Appointment["status"], string> = {
  scheduled: "Scheduled",
  "checked-in": "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function WeekOverviewGrid({
  clinicians,
  appointments,
  selectedDate,
}: WeekOverviewGridProps) {
  const openEditDrawer = useSchedulerStore((s) => s.openEditDrawer);
  const openCreateDrawer = useSchedulerStore((s) => s.openCreateDrawer);
  const setSelectedDate = useSchedulerStore((s) => s.setSelectedDate);
  const setViewMode = useSchedulerStore((s) => s.setViewMode);

  const weekDates = getWorkWeekDates(selectedDate);
  const todayIso = toIsoDate(new Date());
  const clinicianMap = new Map(clinicians.map((c) => [c.id, c]));

  return (
    <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface-raised)] lg:grid-cols-5 lg:divide-x lg:divide-y-0">
      {weekDates.map((iso) => {
        const { weekday, dayNum, month } = formatDayHeading(iso);
        const isToday = iso === todayIso;
        const dayAppts = appointments
          .filter((a) => a.date === iso)
          .sort((a, b) => a.startMinutes - b.startMinutes);

        return (
          <div key={iso} className="flex flex-col lg:min-h-[460px]">
            {/* Day Header */}
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-axis)] px-3.5 py-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(iso);
                  setViewMode("day");
                }}
                className="flex items-center gap-2.5 text-left transition-colors hover:text-[var(--accent-primary)]"
              >
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold tabular-nums ${
                    isToday
                      ? "bg-[var(--accent-primary)] text-white"
                      : "bg-[var(--bg-surface-raised)] text-[var(--text-primary)] ring-1 ring-[var(--border-subtle)]"
                  }`}
                >
                  {dayNum}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-[var(--text-primary)]">
                    {weekday}
                  </span>
                  <span className="block text-xs text-[var(--text-muted)]">
                    {month} · {dayAppts.length}{" "}
                    {dayAppts.length === 1 ? "visit" : "visits"}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => openCreateDrawer({ date: iso })}
                aria-label={`Add appointment on ${weekday}, ${month} ${dayNum}`}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-raised)] hover:text-[var(--accent-primary)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Day Appointment List */}
            <div className="flex-1 space-y-2 p-3">
              {dayAppts.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                  No visits scheduled
                </p>
              ) : (
                dayAppts.map((appt) => {
                  const doc = clinicianMap.get(appt.clinicianId);
                  return (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => openEditDrawer(appt.id)}
                      className={`w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-axis)] ${
                        appt.status === "cancelled" ? "opacity-55" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                        <span className="font-medium">
                          {formatMinutes(appt.startMinutes)} ·{" "}
                          {appt.durationMinutes}m
                        </span>
                        {doc && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 rounded-full ${CLINICIAN_SWATCH[doc.accent]}`}
                            />
                            <span>{doc.initials}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
                        {appt.patientName}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {appt.title}
                      </p>
                      {appt.status !== "scheduled" && (
                        <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                          {STATUS_LABEL[appt.status]}
                        </p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
