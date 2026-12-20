"use client";

import React from "react";
import {
  AlertOctagon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import { useResetDemoData } from "@/hooks/useAppointments";
import { parseIsoDate } from "@/lib/scheduling";
import type { AppointmentStatus } from "@/types/scheduler";

interface SchedulerToolbarProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

const STATUS_OPTIONS: { value: AppointmentStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "scheduled", label: "Scheduled" },
  { value: "checked-in", label: "Checked In" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function SchedulerToolbar({ searchInputRef }: SchedulerToolbarProps) {
  const selectedDate = useSchedulerStore((s) => s.selectedDate);
  const viewMode = useSchedulerStore((s) => s.viewMode);
  const statusFilter = useSchedulerStore((s) => s.statusFilter);
  const searchQuery = useSchedulerStore((s) => s.searchQuery);
  const simulateApiError = useSchedulerStore((s) => s.simulateApiError);

  const stepDate = useSchedulerStore((s) => s.stepDate);
  const jumpToToday = useSchedulerStore((s) => s.jumpToToday);
  const setViewMode = useSchedulerStore((s) => s.setViewMode);
  const setStatusFilter = useSchedulerStore((s) => s.setStatusFilter);
  const setSearchQuery = useSchedulerStore((s) => s.setSearchQuery);
  const setSimulateApiError = useSchedulerStore((s) => s.setSimulateApiError);
  const openCreateDrawer = useSchedulerStore((s) => s.openCreateDrawer);
  const resetDemoMutation = useResetDemoData();

  const dateObj = parseIsoDate(selectedDate);
  const formattedHeading = dateObj.toLocaleDateString("en-US", {
    weekday: viewMode === "day" ? "long" : undefined,
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-3 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
      {/* Row 1: Date Navigation, View Switch, Chaos Toggle, Primary CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => stepDate(-1)}
              aria-label="Previous period"
              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-slate-950"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-white hover:text-slate-950"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => stepDate(1)}
              aria-label="Next period"
              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-slate-950"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            <CalendarDays className="h-4 w-4 text-indigo-600" />
            <span>{formattedHeading}</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Day / Week Toggle */}
          <div
            role="group"
            aria-label="Calendar view mode"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => setViewMode("day")}
              className={`rounded-lg px-3 py-1.5 transition-all ${
                viewMode === "day"
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`rounded-lg px-3 py-1.5 transition-all ${
                viewMode === "week"
                  ? "bg-white text-slate-950 shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Week
            </button>
          </div>

          {/* Simulate API Error Toggle for testing optimistic rollback live */}
          <button
            type="button"
            role="switch"
            aria-checked={simulateApiError}
            onClick={() => setSimulateApiError(!simulateApiError)}
            title="Toggle simulated 503 server error to inspect TanStack Query optimistic rollback"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              simulateApiError
                ? "border-rose-300 bg-rose-50 text-rose-800"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
            }`}
          >
            <AlertOctagon
              className={`h-3.5 w-3.5 ${
                simulateApiError ? "text-rose-600" : "text-slate-400"
              }`}
            />
            <span>{simulateApiError ? "API Error: ON" : "Simulate Error"}</span>
          </button>

          {/* Reset Demo Data */}
          <button
            type="button"
            onClick={() => resetDemoMutation.mutate()}
            disabled={resetDemoMutation.isPending}
            title="Restore initial seeded appointments in localStorage"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
            <span>Reset Demo</span>
          </button>

          {/* Book Appointment */}
          <button
            type="button"
            onClick={() => openCreateDrawer()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-600"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Appointment</span>
            <kbd className="ml-1 hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Row 2: Search + Status Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter patient or reason... (press /)"
            aria-label="Search appointments"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                statusFilter === opt.value
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
