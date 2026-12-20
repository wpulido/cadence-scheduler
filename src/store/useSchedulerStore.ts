"use client";

import { create } from "zustand";
import { addDays, toIsoDate } from "@/lib/scheduling";
import type {
  AppointmentStatus,
  CalendarViewMode,
  ToastMessage,
} from "@/types/scheduler";

export interface DrawerDraft {
  mode: "create" | "edit";
  appointmentId?: string;
  clinicianId?: string;
  date?: string;
  startMinutes?: number;
}

interface SchedulerState {
  selectedDate: string;
  viewMode: CalendarViewMode;
  selectedClinicianIds: string[];
  statusFilter: AppointmentStatus | "all";
  searchQuery: string;
  simulateApiError: boolean;
  drawer: DrawerDraft | null;
  toasts: ToastMessage[];

  setSelectedDate: (date: string) => void;
  stepDate: (direction: -1 | 1) => void;
  jumpToToday: () => void;
  setViewMode: (mode: CalendarViewMode) => void;
  toggleClinician: (id: string) => void;
  clearClinicianFilter: () => void;
  setStatusFilter: (status: AppointmentStatus | "all") => void;
  setSearchQuery: (query: string) => void;
  setSimulateApiError: (enabled: boolean) => void;
  openCreateDrawer: (prefill?: {
    clinicianId?: string;
    date?: string;
    startMinutes?: number;
  }) => void;
  openEditDrawer: (appointmentId: string) => void;
  closeDrawer: () => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
}

export const useSchedulerStore = create<SchedulerState>((set) => ({
  selectedDate: toIsoDate(new Date()),
  viewMode: "day",
  selectedClinicianIds: [],
  statusFilter: "all",
  searchQuery: "",
  simulateApiError: false,
  drawer: null,
  toasts: [],

  setSelectedDate: (selectedDate) => set({ selectedDate }),
  stepDate: (direction) =>
    set((state) => ({
      selectedDate: addDays(
        state.selectedDate,
        state.viewMode === "week" ? direction * 7 : direction
      ),
    })),
  jumpToToday: () => set({ selectedDate: toIsoDate(new Date()) }),
  setViewMode: (viewMode) => set({ viewMode }),
  toggleClinician: (id) =>
    set((state) => {
      const exists = state.selectedClinicianIds.includes(id);
      return {
        selectedClinicianIds: exists
          ? state.selectedClinicianIds.filter((item) => item !== id)
          : [...state.selectedClinicianIds, id],
      };
    }),
  clearClinicianFilter: () => set({ selectedClinicianIds: [] }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSimulateApiError: (simulateApiError) => set({ simulateApiError }),
  openCreateDrawer: (prefill) =>
    set((state) => ({
      drawer: {
        mode: "create",
        clinicianId: prefill?.clinicianId,
        date: prefill?.date ?? state.selectedDate,
        startMinutes: prefill?.startMinutes ?? 9 * 60,
      },
    })),
  openEditDrawer: (appointmentId) =>
    set({
      drawer: { mode: "edit", appointmentId },
    }),
  closeDrawer: () => set({ drawer: null }),
  pushToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { ...toast, id }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4200);
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
