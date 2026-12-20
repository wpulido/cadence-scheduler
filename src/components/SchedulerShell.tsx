"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Activity, CheckCircle2, CalendarClock, Users } from "lucide-react";
import { useScheduleQuery } from "@/hooks/useAppointments";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import { getAvailableStartSlots } from "@/lib/scheduling";
import { SchedulerToolbar } from "@/components/SchedulerToolbar";
import { DayResourceGrid } from "@/components/DayResourceGrid";
import { WeekOverviewGrid } from "@/components/WeekOverviewGrid";
import { AppointmentDrawer } from "@/components/AppointmentDrawer";
import { ToastViewport } from "@/components/ToastViewport";

export function SchedulerShell() {
  const { data, isLoading, isError, refetch } = useScheduleQuery();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedDate = useSchedulerStore((s) => s.selectedDate);
  const viewMode = useSchedulerStore((s) => s.viewMode);
  const selectedClinicianIds = useSchedulerStore((s) => s.selectedClinicianIds);
  const statusFilter = useSchedulerStore((s) => s.statusFilter);
  const searchQuery = useSchedulerStore((s) => s.searchQuery);

  const toggleClinician = useSchedulerStore((s) => s.toggleClinician);
  const clearClinicianFilter = useSchedulerStore((s) => s.clearClinicianFilter);
  const openCreateDrawer = useSchedulerStore((s) => s.openCreateDrawer);
  const closeDrawer = useSchedulerStore((s) => s.closeDrawer);
  const jumpToToday = useSchedulerStore((s) => s.jumpToToday);
  const setViewMode = useSchedulerStore((s) => s.setViewMode);

  // Global keyboard shortcuts (disabled when typing in form fields)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "Escape") {
        closeDrawer();
        return;
      }

      if (isTyping) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        openCreateDrawer();
      } else if (e.key.toLowerCase() === "t") {
        jumpToToday();
      } else if (e.key.toLowerCase() === "d") {
        setViewMode("day");
      } else if (e.key.toLowerCase() === "w") {
        setViewMode("week");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeDrawer, openCreateDrawer, jumpToToday, setViewMode]);

  const clinicians = data?.clinicians ?? [];
  const allAppointments = data?.appointments ?? [];

  const visibleClinicians = useMemo(() => {
    if (selectedClinicianIds.length === 0) return clinicians;
    return clinicians.filter((c) => selectedClinicianIds.includes(c.id));
  }, [clinicians, selectedClinicianIds]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allAppointments.filter((appt) => {
      if (
        selectedClinicianIds.length > 0 &&
        !selectedClinicianIds.includes(appt.clinicianId)
      ) {
        return false;
      }
      if (statusFilter !== "all" && appt.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        !appt.patientName.toLowerCase().includes(q) &&
        !appt.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allAppointments, selectedClinicianIds, statusFilter, searchQuery]);

  const dayMetrics = useMemo(() => {
    const todays = allAppointments.filter(
      (a) => a.date === selectedDate && a.status !== "cancelled"
    );
    const checkedIn = todays.filter((a) => a.status === "checked-in").length;
    const openSlots = visibleClinicians.reduce(
      (acc, doc) =>
        acc +
        getAvailableStartSlots(allAppointments, doc.id, selectedDate, 30).length,
      0
    );
    return {
      total: todays.length,
      checkedIn,
      openSlots,
    };
  }, [allAppointments, visibleClinicians, selectedDate]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      {/* Top App Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 font-mono text-xs font-bold text-white">
              CS
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-950">
                Cadence Scheduler
              </h1>
              <p className="text-xs font-medium text-slate-600">
                Clinical Resource Calendar · TanStack Query Optimistic UI + Zustand
              </p>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-indigo-600" />
              <span className="font-medium text-slate-600">Day visits:</span>
              <strong className="font-mono font-bold text-slate-950 tabular-nums">
                {dayMetrics.total}
              </strong>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span className="font-medium text-slate-600">Checked in:</span>
              <strong className="font-mono font-bold text-slate-950 tabular-nums">
                {dayMetrics.checkedIn}
              </strong>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <Activity className="h-3.5 w-3.5 text-amber-600" />
              <span className="font-medium text-slate-600">Open 30m slots:</span>
              <strong className="font-mono font-bold text-slate-950 tabular-nums">
                {dayMetrics.openSlots}
              </strong>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Clinician Filter Bar */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Users className="h-3.5 w-3.5" />
            Clinicians:
          </span>
          <button
            type="button"
            onClick={clearClinicianFilter}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              selectedClinicianIds.length === 0
                ? "bg-slate-950 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            All ({clinicians.length})
          </button>
          {clinicians.map((doc) => {
            const active = selectedClinicianIds.includes(doc.id);
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => toggleClinician(doc.id)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-white text-slate-800 hover:border-indigo-300"
                }`}
              >
                {doc.name}
              </button>
            );
          })}
        </div>

        {/* Main Workspace Container */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <SchedulerToolbar searchInputRef={searchInputRef} />

          {isLoading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading clinical schedule...
            </div>
          ) : isError ? (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-rose-700">
                Could not load schedule data.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-3 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white"
              >
                Retry
              </button>
            </div>
          ) : viewMode === "day" ? (
            <DayResourceGrid
              clinicians={visibleClinicians}
              appointments={filteredAppointments}
              allAppointments={allAppointments}
              date={selectedDate}
            />
          ) : (
            <WeekOverviewGrid
              clinicians={visibleClinicians}
              appointments={filteredAppointments}
              selectedDate={selectedDate}
            />
          )}
        </section>

        {/* Keyboard Shortcuts Legend */}
        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Shortcuts: <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">N</kbd> New
            </span>
            <span>
              <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">T</kbd> Today
            </span>
            <span>
              <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">D</kbd> / <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">W</kbd> Day/Week
            </span>
            <span>
              <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px]">/</kbd> Search
            </span>
          </div>
          <span>Built by Wistremiro Pulido · Open-Source Reference Architecture</span>
        </footer>
      </main>

      <AppointmentDrawer
        clinicians={clinicians}
        appointments={allAppointments}
      />
      <ToastViewport />
    </div>
  );
}
