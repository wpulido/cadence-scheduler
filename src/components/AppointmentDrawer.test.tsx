import React from "react";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppointmentDrawer } from "@/components/AppointmentDrawer";
import { useSchedulerStore } from "@/store/useSchedulerStore";
import { CLINICIANS } from "@/lib/mockDb";
import type { Appointment } from "@/types/scheduler";

const MOCK_APPOINTMENTS: Appointment[] = [
  {
    id: "apt-existing",
    clinicianId: "doc-elena",
    patientName: "Camila Herrera",
    title: "Annual Physical",
    type: "consultation",
    status: "scheduled",
    date: "2027-01-12",
    startMinutes: 9 * 60,
    durationMinutes: 60,
  },
];

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

describe("AppointmentDrawer conflict validation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useSchedulerStore.setState({
      selectedDate: "2027-01-12",
      drawer: {
        mode: "create",
        clinicianId: "doc-elena",
        date: "2027-01-12",
        startMinutes: 9 * 60, // Intentionally conflicts with Camila Herrera
      },
      toasts: [],
    });
  });

  it("blocks booking on a conflicting slot and clears conflict when picking a suggested slot", async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <AppointmentDrawer
        clinicians={CLINICIANS}
        appointments={MOCK_APPOINTMENTS}
      />
    );

    // Live conflict alert appears immediately
    expect(screen.getByRole("alert")).toHaveTextContent(/Camila Herrera/i);

    // Fill required fields — submit remains disabled due to conflict
    await user.type(screen.getByLabelText(/Patient Name/i), "Jordan Alvarez");
    await user.type(screen.getByLabelText(/Visit Reason/i), "Blood Work");

    const submitBtn = screen.getByRole("button", { name: /Book Appointment/i });
    expect(submitBtn).toBeDisabled();

    // Click the first suggested available slot (8:00 AM)
    const suggestedSlotBtn = screen.getByRole("button", { name: "8:00 AM" });
    await user.click(suggestedSlotBtn);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.getByText(/Slot available — zero scheduling conflicts/i)
    ).toBeInTheDocument();
    expect(submitBtn).toBeEnabled();
  });

  it("previews freed and filled slots before confirming a move in edit mode", async () => {
    const user = userEvent.setup();
    useSchedulerStore.setState({
      selectedDate: "2027-01-12",
      drawer: {
        mode: "edit",
        appointmentId: "apt-existing",
      },
      toasts: [],
    });

    renderWithQuery(
      <AppointmentDrawer
        clinicians={CLINICIANS}
        appointments={MOCK_APPOINTMENTS}
      />
    );

    expect(screen.queryByText(/Move summary/i)).not.toBeInTheDocument();

    // Shift Camila Herrera from 9:00 AM (540) to 10:30 AM (630)
    await user.selectOptions(screen.getByLabelText(/Start Time/i), "630");

    expect(screen.getByText(/Move summary/i)).toBeInTheDocument();
    expect(screen.getByText(/9:00 AM – 10:00 AM/i)).toBeInTheDocument();
    expect(screen.getByText(/10:30 AM – 11:30 AM/i)).toBeInTheDocument();
  });
});
