"use client";

import React from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import {
  SLOT_STEP_MINUTES,
  WORKDAY_END_MINUTES,
  WORKDAY_START_MINUTES,
  findSlotConflicts,
  formatMinutes,
  formatTimeRange,
  getAvailableStartSlots,
  isWithinWorkday,
} from "@/lib/scheduling";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import { useUpdateAppointment } from "@/hooks/useAppointments";
import { CLINICIAN_SWATCH } from "@/components/SchedulerToolbar";
import type { Appointment, Clinician } from "@/types/scheduler";

interface DayResourceGridProps {
  clinicians: Clinician[];
  appointments: Appointment[];
  allAppointments: Appointment[];
  date: string;
}

const PIXELS_PER_30_MIN = 66;

const LANE_CARD: Record<Clinician["accent"], string> = {
  indigo:
    "border-[#cfdbe7] border-l-[#2c4f73] bg-[#f2f6fa] hover:bg-[#e9f0f7] text-[#172b40]",
  emerald:
    "border-[#c8ddd3] border-l-[#1f5e4b] bg-[#eff6f2] hover:bg-[#e5f0ea] text-[#13382c]",
  amber:
    "border-[#e4d3bc] border-l-[#92581d] bg-[#faf4ec] hover:bg-[#f4eadc] text-[#472a0d]",
  rose:
    "border-[#e2c9ce] border-l-[#8a3a47] bg-[#faf1f2] hover:bg-[#f5e6e8] text-[#4a1c24]",
};

const STATUS_LABEL: Record<Appointment["status"], string> = {
  scheduled: "Scheduled",
  "checked-in": "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_TEXT_STYLE: Record<Appointment["status"], string> = {
  scheduled: "text-[var(--text-secondary)]",
  "checked-in": "text-[#174f3f] font-semibold",
  completed: "text-[var(--text-muted)]",
  cancelled: "text-[#8f2232] line-through",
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
        description: `${appt.patientName} must stay between 8:00 AM and 6:00 PM.`,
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
      const blocker = conflict.conflictingAppointments[0];
      pushToast({
        variant: "error",
        title: "Move blocked by conflict",
        description: blocker
          ? `${formatTimeRange(nextStart, appt.durationMinutes)} overlaps ${blocker.patientName} (${formatTimeRange(blocker.startMinutes, blocker.durationMinutes)}).`
          : "Selected time overlaps another visit.",
      });
      return;
    }

    updateMutation.mutate({
      id: appt.id,
      startMinutes: nextStart,
    });
  };

  if (clinicians.length === 0) {
    return (
      <div className="px-6 py-12 text-center text-sm text-[var(--text-secondary)]">
        No clinicians selected. Choose a clinician above to view their schedule.
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface-raised)]">
      {/* Phone & portrait-tablet grouped schedule list (< 1024px) */}
      <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] md:grid-cols-2 md:divide-y-0 lg:hidden">
        {clinicians.map((doc) => {
          const laneAppointments = appointments
            .filter((a) => a.clinicianId === doc.id && a.date === date)
            .sort((a, b) => a.startMinutes - b.startMinutes);
          const openSlots = getAvailableStartSlots(
            allAppointments,
            doc.id,
            date,
            30
          );
          const firstOpen = openSlots[0] ?? WORKDAY_START_MINUTES;

          return (
            <section
              key={doc.id}
              aria-label={`${doc.name} schedule`}
              className="p-4 md:border-b md:border-r md:border-[var(--border-subtle)] md:[&:nth-child(2n)]:border-r-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${CLINICIAN_SWATCH[doc.accent]}`}
                    />
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {doc.name}
                    </h2>
                  </div>
                  <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                    {doc.specialty} · {doc.room}
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-muted)] tabular-nums">
                    {laneAppointments.length}{" "}
                    {laneAppointments.length === 1 ? "visit" : "visits"} ·{" "}
                    {openSlots.length} open 30-min slots
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openCreateDrawer({
                      clinicianId: doc.id,
                      date,
                      startMinutes: firstOpen,
                    })
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Book</span>
                </button>
              </div>

              {laneAppointments.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-axis)] px-3.5 py-3 text-sm text-[var(--text-secondary)]">
                  No visits match this view. Next open slot:{" "}
                  <span className="font-medium text-[var(--text-primary)] tabular-nums">
                    {formatMinutes(firstOpen)}
                  </span>
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {laneAppointments.map((appt) => (
                    <li
                      key={appt.id}
                      className={`rounded-lg border border-l-[3px] p-3 ${
                        LANE_CARD[doc.accent]
                      } ${appt.status === "cancelled" ? "opacity-65" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(appt.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-sm font-semibold tabular-nums">
                            {formatTimeRange(
                              appt.startMinutes,
                              appt.durationMinutes
                            )}
                          </p>
                          <p className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                            {appt.patientName}
                          </p>
                          <p className="text-sm opacity-90">{appt.title}</p>
                        </button>
                        <span
                          className={`shrink-0 text-xs ${STATUS_TEXT_STYLE[appt.status]}`}
                        >
                          {STATUS_LABEL[appt.status]}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-black/10 pt-2">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(appt.id)}
                          className="rounded-md border border-[var(--border-subtle)] bg-white/90 px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                        >
                          Edit visit
                        </button>
                        {appt.status !== "cancelled" && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => handleQuickShift(e, appt, -30)}
                              aria-label={`Move ${appt.patientName} 30 minutes earlier`}
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-white/90 px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>30m earlier</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleQuickShift(e, appt, 30)}
                              aria-label={`Move ${appt.patientName} 30 minutes later`}
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-white/90 px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>30m later</span>
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Desktop multi-clinician timeline (>= 1024px) */}
      <div className="hidden overflow-x-auto lg:block">
        <div
          style={{
            minWidth: `${76 + clinicians.length * 205}px`,
          }}
        >
          {/* Pinned Clinician Column Headers */}
          <div
            className="grid border-b border-[var(--border-subtle)] bg-[var(--bg-axis)]"
            style={{
              gridTemplateColumns: `76px repeat(${clinicians.length}, minmax(205px, 1fr))`,
            }}
          >
            <div className="flex items-center justify-end border-r border-[var(--border-subtle)] px-2.5 py-3 text-xs font-medium text-[var(--text-muted)]">
              Time
            </div>
            {clinicians.map((doc) => {
              const count = appointments.filter(
                (a) => a.clinicianId === doc.id && a.date === date
              ).length;
              const openCount = getAvailableStartSlots(
                allAppointments,
                doc.id,
                date,
                30
              ).length;

              return (
                <div
                  key={doc.id}
                  className="flex items-start justify-between gap-2 border-r border-[var(--border-subtle)] px-3.5 py-3 last:border-r-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${CLINICIAN_SWATCH[doc.accent]}`}
                      />
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {doc.name}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                      {doc.specialty} · {doc.room}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-[var(--text-secondary)] tabular-nums">
                    <p className="font-semibold text-[var(--text-primary)]">
                      {count} {count === 1 ? "visit" : "visits"}
                    </p>
                    <p className="text-[var(--text-muted)]">{openCount} open</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Time Grid + Positioned Appointments */}
          <div
            className="grid"
            style={{
              gridTemplateColumns: `76px repeat(${clinicians.length}, minmax(205px, 1fr))`,
            }}
          >
            {/* Left Time Axis */}
            <div className="border-r border-[var(--border-subtle)] bg-[var(--bg-axis)]">
              {slots.map((minutes) => (
                <div
                  key={minutes}
                  style={{ height: PIXELS_PER_30_MIN }}
                  className="flex items-start justify-end border-b border-[var(--border-hairline)] pr-2.5 pt-1.5 text-xs font-medium text-[var(--text-muted)] tabular-nums"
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
                  className="relative border-r border-[var(--border-subtle)] last:border-r-0"
                >
                  {/* Grid cells: non-interactive spacer where occupied, interactive button where open */}
                  {slots.map((minutes) => {
                    const slotEnd = minutes + SLOT_STEP_MINUTES;
                    const isCoveredByCard = laneAppointments.some(
                      (appt) =>
                        appt.startMinutes < slotEnd &&
                        appt.startMinutes + appt.durationMinutes > minutes
                    );
                    const borderClass =
                      minutes % 60 === 30
                        ? "border-[var(--border-subtle)]/75"
                        : "border-[var(--border-hairline)]";

                    if (isCoveredByCard) {
                      return (
                        <div
                          key={minutes}
                          aria-hidden="true"
                          style={{ height: PIXELS_PER_30_MIN }}
                          className={`w-full border-b ${borderClass}`}
                        />
                      );
                    }

                    return (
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
                        className={`group flex w-full items-center justify-center border-b text-transparent transition-colors hover:bg-[var(--accent-soft)]/55 hover:text-[var(--accent-primary)] focus-visible:bg-[var(--accent-soft)]/55 focus-visible:text-[var(--accent-primary)] ${borderClass}`}
                      >
                        <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 tabular-nums">
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{formatMinutes(minutes)}</span>
                        </span>
                      </button>
                    );
                  })}

                  {/* Positioned Appointment Cards */}
                  {laneAppointments.map((appt) => {
                    const top =
                      ((appt.startMinutes - WORKDAY_START_MINUTES) /
                        SLOT_STEP_MINUTES) *
                      PIXELS_PER_30_MIN;
                    const height =
                      (appt.durationMinutes / SLOT_STEP_MINUTES) *
                        PIXELS_PER_30_MIN -
                      6;
                    const isCompact = appt.durationMinutes <= 30;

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
                        aria-label={`${appt.patientName}, ${appt.title}, ${formatTimeRange(appt.startMinutes, appt.durationMinutes)}, ${STATUS_LABEL[appt.status]}`}
                        style={{ top: top + 3, height: Math.max(height, 58) }}
                        className={`group absolute inset-x-1.5 z-10 flex cursor-pointer flex-col justify-between overflow-hidden rounded-lg border border-l-[3px] px-2.5 py-1.5 transition-colors ${
                          LANE_CARD[doc.accent]
                        } ${appt.status === "cancelled" ? "opacity-60" : ""}`}
                      >
                        {isCompact ? (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-[13px] font-semibold leading-tight text-[var(--text-primary)]">
                                {appt.patientName}
                              </p>
                              <div className="flex shrink-0 items-center gap-1">
                                <span className="text-xs font-medium opacity-85 tabular-nums group-hover:hidden group-focus-within:hidden">
                                  {formatMinutes(appt.startMinutes)}
                                </span>
                                {appt.status !== "cancelled" && (
                                  <div className="hidden items-center gap-0.5 group-hover:flex group-focus-within:flex">
                                    <button
                                      type="button"
                                      onClick={(e) =>
                                        handleQuickShift(e, appt, -30)
                                      }
                                      title="Move 30 minutes earlier"
                                      aria-label={`Move ${appt.patientName} 30 minutes earlier`}
                                      className="rounded border border-black/10 bg-white/95 p-0.5 text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                                    >
                                      <ArrowUp
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) =>
                                        handleQuickShift(e, appt, 30)
                                      }
                                      title="Move 30 minutes later"
                                      aria-label={`Move ${appt.patientName} 30 minutes later`}
                                      className="rounded border border-black/10 bg-white/95 p-0.5 text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                                    >
                                      <ArrowDown
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-xs leading-tight opacity-90">
                                {appt.title}
                              </p>
                              {appt.status !== "scheduled" && (
                                <span
                                  className={`shrink-0 text-xs leading-tight ${STATUS_TEXT_STYLE[appt.status]}`}
                                >
                                  {STATUS_LABEL[appt.status]}
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold leading-snug text-[var(--text-primary)]">
                                  {appt.patientName}
                                </p>
                                <p className="truncate text-xs leading-snug opacity-90">
                                  {appt.title}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 text-xs ${STATUS_TEXT_STYLE[appt.status]}`}
                              >
                                {STATUS_LABEL[appt.status]}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate text-xs font-medium opacity-85 tabular-nums">
                                {formatTimeRange(
                                  appt.startMinutes,
                                  appt.durationMinutes
                                )}
                              </span>

                              {/* Quick ±30m optimistic reschedule buttons */}
                              {appt.status !== "cancelled" && (
                                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                                  <button
                                    type="button"
                                    onClick={(e) =>
                                      handleQuickShift(e, appt, -30)
                                    }
                                    title="Move 30 minutes earlier"
                                    aria-label={`Move ${appt.patientName} 30 minutes earlier`}
                                    className="rounded border border-black/10 bg-white/95 p-1 text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                                  >
                                    <ArrowUp
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) =>
                                      handleQuickShift(e, appt, 30)
                                    }
                                    title="Move 30 minutes later"
                                    aria-label={`Move ${appt.patientName} 30 minutes later`}
                                    className="rounded border border-black/10 bg-white/95 p-1 text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                                  >
                                    <ArrowDown
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
