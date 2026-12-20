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
import type { Appointment, Clinician } from "@/types/scheduler";

interface WeekOverviewGridProps {
  clinicians: Clinician[];
  appointments: Appointment[];
  selectedDate: string;
}

const DOT_COLOR: Record<Clinician["accent"], string> = {
  indigo: "bg-indigo-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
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
    <div className="grid grid-cols-1 divide-y divide-slate-200 bg-white md:grid-cols-5 md:divide-x md:divide-y-0">
      {weekDates.map((iso) => {
        const { weekday, dayNum, month } = formatDayHeading(iso);
        const isToday = iso === todayIso;
        const dayAppts = appointments
          .filter((a) => a.date === iso)
          .sort((a, b) => a.startMinutes - b.startMinutes);

        return (
          <div key={iso} className="flex min-h-[460px] flex-col">
            {/* Day Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(iso);
                  setViewMode("day");
                }}
                className="text-left transition-colors hover:text-indigo-600"
              >
                <span className="block font-mono text-[10px] font-bold text-slate-600 uppercase">
                  {weekday} · {month}
                </span>
                <span
                  className={`mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums ${
                    isToday
                      ? "bg-indigo-600 text-white"
                      : "text-slate-900"
                  }`}
                >
                  {dayNum}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openCreateDrawer({ date: iso })}
                aria-label={`Add appointment on ${iso}`}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-indigo-600"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Day Appointment List */}
            <div className="flex-1 space-y-2 p-2.5">
              {dayAppts.length === 0 ? (
                <p className="py-8 text-center text-xs font-medium text-slate-500">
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
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/40 ${
                        appt.status === "cancelled" ? "opacity-50" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[10px] font-semibold text-slate-600 tabular-nums">
                          {formatMinutes(appt.startMinutes)}
                        </span>
                        {doc && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                DOT_COLOR[doc.accent]
                              }`}
                            />
                            {doc.initials}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-bold text-slate-950">
                        {appt.patientName}
                      </p>
                      <p className="truncate text-[11px] font-medium text-slate-600">
                        {appt.title}
                      </p>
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
