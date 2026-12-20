export type AppointmentStatus =
  | "scheduled"
  | "checked-in"
  | "completed"
  | "cancelled";

export type AppointmentType =
  | "consultation"
  | "follow-up"
  | "procedure"
  | "telehealth";

export type CalendarViewMode = "day" | "week";

export interface Clinician {
  id: string;
  name: string;
  specialty: string;
  room: string;
  accent: "indigo" | "emerald" | "amber" | "rose";
  initials: string;
}

export interface Appointment {
  id: string;
  clinicianId: string;
  patientName: string;
  title: string;
  type: AppointmentType;
  status: AppointmentStatus;
  /** ISO date string YYYY-MM-DD */
  date: string;
  /** Minutes from midnight (e.g., 540 = 09:00) */
  startMinutes: number;
  /** Duration in minutes (e.g., 30, 45, 60) */
  durationMinutes: number;
  notes?: string;
}

export interface CreateAppointmentInput {
  clinicianId: string;
  patientName: string;
  title: string;
  type: AppointmentType;
  date: string;
  startMinutes: number;
  durationMinutes: number;
  notes?: string;
}

export interface UpdateAppointmentInput {
  id: string;
  clinicianId?: string;
  patientName?: string;
  title?: string;
  type?: AppointmentType;
  status?: AppointmentStatus;
  date?: string;
  startMinutes?: number;
  durationMinutes?: number;
  notes?: string;
}

export interface ConflictResult {
  hasConflict: boolean;
  conflictingAppointments: Appointment[];
}

export interface ToastMessage {
  id: string;
  variant: "success" | "error" | "info";
  title: string;
  description?: string;
}
