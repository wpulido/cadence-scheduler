"use client";

import React, { useEffect, useMemo, useRef } from "react";
import {
  AlertOctagon,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  useResetDemoData,
  useScheduleQuery,
} from "@/hooks/useAppointments";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import {
  formatDayHeading,
  getAvailableStartSlots,
  getWorkWeekDates,
  parseIsoDate,
} from "@/lib/scheduling";
import {
  CLINICIAN_SWATCH,
  SchedulerToolbar,
} from "@/components/SchedulerToolbar";
import { DayResourceGrid } from "@/components/DayResourceGrid";
import { WeekOverviewGrid } from "@/components/WeekOverviewGrid";
import { AppointmentDrawer } from "@/components/AppointmentDrawer";
import { ToastViewport } from "@/components/ToastViewport";

const STATUS_NAMES: Record<string, string> = {
  scheduled: "Scheduled",
  "checked-in": "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function SchedulerShell() {
  const { data, isLoading, isError, refetch } = useScheduleQuery();
  const resetDemoMutation = useResetDemoData();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedDate = useSchedulerStore((s) => s.selectedDate);
  const viewMode = useSchedulerStore((s) => s.viewMode);
  const selectedClinicianIds = useSchedulerStore((s) => s.selectedClinicianIds);
  const statusFilter = useSchedulerStore((s) => s.statusFilter);
  const searchQuery = useSchedulerStore((s) => s.searchQuery);
  const simulateApiError = useSchedulerStore((s) => s.simulateApiError);

  const stepDate = useSchedulerStore((s) => s.stepDate);
  const jumpToToday = useSchedulerStore((s) => s.jumpToToday);
  const setViewMode = useSchedulerStore((s) => s.setViewMode);
  const clearClinicianFilter = useSchedulerStore((s) => s.clearClinicianFilter);
  const setStatusFilter = useSchedulerStore((s) => s.setStatusFilter);
  const setSearchQuery = useSchedulerStore((s) => s.setSearchQuery);
  const setSimulateApiError = useSchedulerStore((s) => s.setSimulateApiError);
  const openCreateDrawer = useSchedulerStore((s) => s.openCreateDrawer);
  const closeDrawer = useSchedulerStore((s) => s.closeDrawer);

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

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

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

  const activePeriodDates = useMemo(
    () =>
      viewMode === "week" ? getWorkWeekDates(selectedDate) : [selectedDate],
    [viewMode, selectedDate]
  );

  const periodHeading = useMemo(() => {
    if (viewMode === "day") {
      return parseIsoDate(selectedDate).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    }
    const first = activePeriodDates[0] ?? selectedDate;
    const last = activePeriodDates[activePeriodDates.length - 1] ?? selectedDate;
    const start = formatDayHeading(first);
    const end = formatDayHeading(last);
    const year = parseIsoDate(last).getFullYear();
    return `${start.month} ${start.dayNum} – ${end.month} ${end.dayNum}, ${year}`;
  }, [viewMode, selectedDate, activePeriodDates]);

  const hasActiveFilters =
    selectedClinicianIds.length > 0 ||
    statusFilter !== "all" ||
    searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    clearClinicianFilter();
    setStatusFilter("all");
    setSearchQuery("");
  };

  // Reconciled capacity & counts strictly matching the active period and filters
  const reconciledScope = useMemo(() => {
    const dateSet = new Set(activePeriodDates);
    const allInPeriod = allAppointments.filter((a) => dateSet.has(a.date));
    const shownInPeriod = filteredAppointments.filter((a) =>
      dateSet.has(a.date)
    );

    const activeTotalInPeriod = allInPeriod.filter(
      (a) => a.status !== "cancelled"
    ).length;

    const shownActiveCount =
      statusFilter === "cancelled"
        ? shownInPeriod.length
        : shownInPeriod.filter((a) => a.status !== "cancelled").length;

    const checkedInShown = shownInPeriod.filter(
      (a) => a.status === "checked-in"
    ).length;

    const clinicianCapacity = visibleClinicians.map((doc) => {
      const openSlots = activePeriodDates.reduce(
        (sum, iso) =>
          sum +
          getAvailableStartSlots(allAppointments, doc.id, iso, 30).length,
        0
      );
      return { doc, openSlots };
    });

    const totalOpenSlots = clinicianCapacity.reduce(
      (sum, item) => sum + item.openSlots,
      0
    );

    return {
      shownVisits: shownActiveCount,
      allActiveVisits: activeTotalInPeriod,
      checkedInShown,
      totalOpenSlots,
      clinicianCapacity,
    };
  }, [
    activePeriodDates,
    allAppointments,
    filteredAppointments,
    visibleClinicians,
    statusFilter,
  ]);

  const filterDescription = useMemo(() => {
    const parts: string[] = [];
    if (selectedClinicianIds.length > 0) {
      parts.push(
        `${visibleClinicians.length} of ${clinicians.length} clinicians`
      );
    }
    if (statusFilter !== "all") {
      parts.push(`status: ${STATUS_NAMES[statusFilter] ?? statusFilter}`);
    }
    if (searchQuery.trim()) {
      parts.push(`matching "${searchQuery.trim()}"`);
    }
    return parts.join(" · ");
  }, [
    selectedClinicianIds.length,
    visibleClinicians.length,
    clinicians.length,
    statusFilter,
    searchQuery,
  ]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="ts-roster">
        {/* Title area: identity + active period */}
        <header className="title">
          <p className="text-sm text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              Cadence
            </span>
            <span aria-hidden="true"> · </span>
            <span>Outpatient resource schedule</span>
          </p>
          <h1 className="ts-title mt-1 text-[clamp(1.375rem,1.05rem+0.9vw,1.875rem)] text-[var(--text-primary)]">
            {periodHeading}
          </h1>
        </header>

        {/* Tools area: date navigation, view switch, main command */}
        <div className="tools" role="region" aria-label="Schedule navigation">
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] p-0.5">
            <button
              type="button"
              onClick={() => stepDate(-1)}
              aria-label={
                viewMode === "week" ? "Previous week" : "Previous day"
              }
              className="rounded-md p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="ts-nav-control rounded-md px-3 py-1.5 text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => stepDate(1)}
              aria-label={viewMode === "week" ? "Next week" : "Next day"}
              className="rounded-md p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Calendar view mode"
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode("day")}
              aria-pressed={viewMode === "day"}
              className={`ts-nav-control rounded-md px-3 py-1.5 transition-colors ${
                viewMode === "day"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              aria-pressed={viewMode === "week"}
              className={`ts-nav-control rounded-md px-3 py-1.5 transition-colors ${
                viewMode === "week"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Week
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateDrawer()}
            className="ts-button"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Appointment</span>
          </button>
        </div>

        {/* Work area: filters attached to the schedule canvas */}
        <main className="work overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)]">
          <SchedulerToolbar
            searchInputRef={searchInputRef}
            clinicians={clinicians}
            hasActiveFilters={hasActiveFilters}
            onClearAllFilters={clearAllFilters}
          />

          {isLoading ? (
            <div className="px-6 py-14 text-center text-sm text-[var(--text-secondary)]">
              Loading clinical schedule...
            </div>
          ) : isError ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold text-[var(--conflict-ink)]">
                Could not load schedule data.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="ts-button mt-3"
              >
                Retry loading schedule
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
        </main>

        {/* Scope area: reconciled capacity figures matching the active period and filters */}
        <section
          aria-label="Schedule capacity summary"
          className="scope rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="ts-title text-base text-[var(--text-primary)]">
                {viewMode === "day" ? "Day capacity" : "Work-week capacity"}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                {hasActiveFilters
                  ? `Filtered: ${filterDescription}`
                  : `All ${clinicians.length} clinicians · ${viewMode === "day" ? "8:00 AM–6:00 PM" : "Mon–Fri, 8:00 AM–6:00 PM"}`}
              </p>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-sm font-medium text-[var(--accent-primary)] underline underline-offset-4 hover:text-[var(--accent-primary-hover)]"
              >
                Show all
              </button>
            )}
          </div>

          <dl className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-3.5 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-[var(--text-secondary)]">
                {statusFilter === "cancelled"
                  ? "Cancelled visits"
                  : "Visits shown"}
              </dt>
              <dd className="mt-0.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                {reconciledScope.shownVisits}
                {hasActiveFilters && statusFilter !== "cancelled" && (
                  <span className="ml-1.5 text-sm font-normal text-[var(--text-muted)]">
                    of {reconciledScope.allActiveVisits}
                  </span>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-sm text-[var(--text-secondary)]">
                Checked in
              </dt>
              <dd className="mt-0.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                {reconciledScope.checkedInShown}
              </dd>
            </div>

            <div>
              <dt className="text-sm text-[var(--text-secondary)]">
                Open 30-min slots
              </dt>
              <dd className="mt-0.5 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                {reconciledScope.totalOpenSlots}
              </dd>
            </div>
          </dl>

          {reconciledScope.clinicianCapacity.length > 0 && (
            <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)] tabular-nums">
              {reconciledScope.clinicianCapacity.map(({ doc, openSlots }) => (
                <li key={doc.id} className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${CLINICIAN_SWATCH[doc.accent]}`}
                  />
                  <span className="font-medium text-[var(--text-primary)]">
                    {doc.name}:
                  </span>
                  <span>{openSlots} open</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Detail area: sandbox verification tools, keyboard shortcuts, attribution */}
        <aside
          aria-label="Sandbox tools and keyboard shortcuts"
          className="detail rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="ts-title text-base text-[var(--text-primary)]">
                Demo sandbox
              </h2>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                {simulateApiError
                  ? "Simulated 503 errors active — edits revert automatically."
                  : "Local browser schedule with rollback testing."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={simulateApiError}
                onClick={() => setSimulateApiError(!simulateApiError)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                  simulateApiError
                    ? "ts-conflict-hatch"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                }`}
              >
                <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                <span>
                  {simulateApiError ? "API Error: ON" : "Simulate Error"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => resetDemoMutation.mutate()}
                disabled={resetDemoMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset Demo</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)]">
            <span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                N
              </kbd>{" "}
              New appointment
            </span>
            <span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                T
              </kbd>{" "}
              Today
            </span>
            <span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                D
              </kbd>{" "}
              /{" "}
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                W
              </kbd>{" "}
              Day or week
            </span>
            <span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                /
              </kbd>{" "}
              Search
            </span>
          </div>

          <footer className="mt-auto border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-muted)]">
            Sample outpatient dataset · Built by Wistremiro Pulido
          </footer>
        </aside>
      </div>

      <AppointmentDrawer
        clinicians={clinicians}
        appointments={allAppointments}
      />
      <ToastViewport />
    </div>
  );
}
