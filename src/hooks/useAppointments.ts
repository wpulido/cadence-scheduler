"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import {
  scheduleRepository,
  type SchedulePayload,
} from "@/lib/scheduleRepository";
import type {
  Appointment,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from "@/types/scheduler";

export type ScheduleResponse = SchedulePayload;

export const SCHEDULE_QUERY_KEY = ["schedule"] as const;

export function useScheduleQuery() {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEY,
    queryFn: () => scheduleRepository.fetchSchedule(),
    staleTime: 30_000,
  });
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();
  const pushToast = useSchedulerStore((s) => s.pushToast);

  return useMutation({
    mutationFn: async (input: CreateAppointmentInput) => {
      const simulateError = useSchedulerStore.getState().simulateApiError;
      return scheduleRepository.createAppointment(input, { simulateError });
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
      return scheduleRepository.updateAppointment(input, { simulateError });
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
      return scheduleRepository.deleteAppointment(id, { simulateError });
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

export function useResetDemoData() {
  const queryClient = useQueryClient();
  const pushToast = useSchedulerStore((s) => s.pushToast);

  return useMutation({
    mutationFn: () => scheduleRepository.resetDemoData(),
    onSuccess: (payload) => {
      queryClient.setQueryData(SCHEDULE_QUERY_KEY, payload);
      pushToast({
        variant: "info",
        title: "Demo data restored",
        description: "Schedule reset to the initial clinical dataset.",
      });
    },
  });
}
