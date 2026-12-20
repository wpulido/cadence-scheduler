"use client";

import React from "react";
import { Search, X } from "lucide-react";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import type { AppointmentStatus, Clinician } from "@/types/scheduler";

interface SchedulerToolbarProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  clinicians: Clinician[];
  hasActiveFilters: boolean;
  onClearAllFilters: () => void;
}

const STATUS_OPTIONS: { value: AppointmentStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "scheduled", label: "Scheduled" },
  { value: "checked-in", label: "Checked in" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export const CLINICIAN_SWATCH: Record<Clinician["accent"], string> = {
  indigo: "bg-[#2c4f73]",
  emerald: "bg-[#1f5e4b]",
  amber: "bg-[#92581d]",
  rose: "bg-[#8a3a47]",
};

export function SchedulerToolbar({
  searchInputRef,
  clinicians,
  hasActiveFilters,
  onClearAllFilters,
}: SchedulerToolbarProps) {
  const selectedClinicianIds = useSchedulerStore((s) => s.selectedClinicianIds);
  const statusFilter = useSchedulerStore((s) => s.statusFilter);
  const searchQuery = useSchedulerStore((s) => s.searchQuery);

  const toggleClinician = useSchedulerStore((s) => s.toggleClinician);
  const clearClinicianFilter = useSchedulerStore((s) => s.clearClinicianFilter);
  const setStatusFilter = useSchedulerStore((s) => s.setStatusFilter);
  const setSearchQuery = useSchedulerStore((s) => s.setSearchQuery);

  return (
    <div className="space-y-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
      {/* Row 1: Clinician resource filter with lane color preview */}
      <div
        role="group"
        aria-label="Filter by clinician"
        className="flex flex-wrap items-center gap-2"
      >
        <span className="mr-1 text-sm font-medium text-[var(--text-secondary)]">
          Clinicians
        </span>
        <button
          type="button"
          onClick={clearClinicianFilter}
          aria-pressed={selectedClinicianIds.length === 0}
          className={`ts-nav-control rounded-lg border px-3 py-1.5 text-sm transition-colors ${
            selectedClinicianIds.length === 0
              ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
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
              aria-pressed={active}
              className={`ts-nav-control inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                active
                  ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  active ? "ring-2 ring-white/80" : ""
                } ${CLINICIAN_SWATCH[doc.accent]}`}
              />
              <span>{doc.name}</span>
            </button>
          );
        })}
      </div>

      {/* Row 2: Search + Status filter + Clear filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient or reason"
            aria-label="Search appointments"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] py-1.5 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Filter by visit status"
            className="flex flex-wrap items-center gap-1.5"
          >
            {STATUS_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  aria-pressed={active}
                  className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/25"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearAllFilters}
              className="ml-1 inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] px-2.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
