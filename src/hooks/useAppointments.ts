"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import type {
  Appointment,
  Clinician,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from "@/types/scheduler";

export interface ScheduleResponse {
  clinicians: Clinician[];
  appointments: Appointment[];
}

export const SCHEDULE_QUERY_KEY = ["schedule"] as const;

async function fetchSchedule(): Promise<ScheduleResponse> {
  const res = await fetch("/api/appointments", { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Failed to load clinical schedule.");
  }
  return (await res.json()) as ScheduleResponse;
}

export function useScheduleQuery() {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEY,
    queryFn: fetchSchedule,
    staleTime: 30_000,
  });
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();
  const pushToast = useSchedulerStore((s) => s.pushToast);

  return useMutation({
    mutationFn: async (input: CreateAppointmentInput) => {
      const simulateError = useSchedulerStore.getState().simulateApiError;
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-simulate-error": String(simulateError),
        },
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as {
        appointment?: Appointment;
        error?: string;
      };
      if (!res.ok || !data.appointment) {
        throw new Error(data.error ?? "Failed to create appointment.");
      }
      return data.appointment;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: SCHEDULE_QUERY_KEY });
      const previous =
        queryClient.getQueryData<ScheduleResponse>(SCHEDULE_QUERY_KEY);

      const optimisticAppt: Appointment = {
        ...input,
        id: `optimistic-${Date.now()}`,
        status: "scheduled",
      };

      queryClient.setQueryData<ScheduleResponse>(SCHEDULE_QUERY_KEY, (old) => {
        if (!old) return old;
        return {
          ...old,
          appointments: [...old.appointments, optimisticAppt],
        };
      });

      return { previous };
    },
    onError: (err, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(SCHEDULE_QUERY_KEY, context.previous);
      }
      pushToast({
        variant: "error",
        title: "Create rolled back",
        description: err.message,
      });
    },
    onSuccess: (created) => {
      pushToast({
        variant: "success",
        title: "Appointment booked",
        description: `${created.patientName} — ${created.title}`,
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEY });
    },
  });
}

export function useUpdateAppointment() {
  const queryClient = useQueryClient();
  const pushToast = useSchedulerStore((s) => s.pushToast);

  return useMutation({
    mutationFn: async (input: UpdateAppointmentInput) => {
      const simulateError = useSchedulerStore.getState().simulateApiError;
      const { id, ...body } = input;
      const res = await fetch(`/api/appointments/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-simulate-error": String(simulateError),
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        appointment?: Appointment;
        error?: string;
      };
      if (!res.ok || !data.appointment) {
        throw new Error(data.error ?? "Failed to update appointment.");
      }
      return data.appointment;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: SCHEDULE_QUERY_KEY });
      const previous =
        queryClient.getQueryData<ScheduleResponse>(SCHEDULE_QUERY_KEY);

      queryClient.setQueryData<ScheduleResponse>(SCHEDULE_QUERY_KEY, (old) => {
        if (!old) return old;
        return {
          ...old,
          appointments: old.appointments.map((appt) =>
            appt.id === input.id ? { ...appt, ...input } : appt
          ),
        };
      });

      return { previous };
    },
    onError: (err, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(SCHEDULE_QUERY_KEY, context.previous);
      }
      pushToast({
        variant: "error",
        title: "Change rolled back",
        description: err.message,
      });
    },
    onSuccess: (updated) => {
      pushToast({
        variant: "success",
        title: "Schedule updated",
        description: `${updated.patientName} (${updated.status})`,
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEY });
    },
  });
}

export function useDeleteAppointment() {
  const queryClient = useQueryClient();
  const pushToast = useSchedulerStore((s) => s.pushToast);

  return useMutation({
    mutationFn: async (id: string) => {
      const simulateError = useSchedulerStore.getState().simulateApiError;
      const res = await fetch(`/api/appointments/${id}`, {
        method: "DELETE",
        headers: {
          "x-simulate-error": String(simulateError),
        },
      });
      const data = (await res.json()) as { deletedId?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to delete appointment.");
      }
      return id;
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: SCHEDULE_QUERY_KEY });
      const previous =
        queryClient.getQueryData<ScheduleResponse>(SCHEDULE_QUERY_KEY);

      queryClient.setQueryData<ScheduleResponse>(SCHEDULE_QUERY_KEY, (old) => {
        if (!old) return old;
        return {
          ...old,
          appointments: old.appointments.filter((appt) => appt.id !== id),
        };
      });

      return { previous };
    },
    onError: (err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(SCHEDULE_QUERY_KEY, context.previous);
      }
      pushToast({
        variant: "error",
        title: "Delete rolled back",
        description: err.message,
      });
    },
    onSuccess: () => {
      pushToast({
        variant: "info",
        title: "Appointment removed",
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEY });
    },
  });
}
