import type { Appointment, Clinician } from "@/types/scheduler";
import { addDays, getWorkWeekDates, toIsoDate } from "@/lib/scheduling";

export const CLINICIANS: Clinician[] = [
  {
    id: "doc-elena",
    name: "Dr. Elena Vance",
    specialty: "Internal Medicine",
    room: "Suite 201",
    accent: "indigo",
    initials: "EV",
  },
  {
    id: "doc-marcus",
    name: "Dr. Marcus Chen",
    specialty: "Cardiology",
    room: "Suite 204",
    accent: "emerald",
    initials: "MC",
  },
  {
    id: "doc-sofia",
    name: "Dr. Sofia Morales",
    specialty: "Pediatrics",
    room: "Suite 108",
    accent: "amber",
    initials: "SM",
  },
  {
    id: "doc-david",
    name: "Dr. David Okafor",
    specialty: "Telehealth & Triage",
    room: "Virtual Room B",
    accent: "rose",
    initials: "DO",
  },
];

export function createSeedAppointments(): Appointment[] {
  const today = toIsoDate(new Date());
  const week = getWorkWeekDates(today);
  const mon = week[0] ?? today;
  const tue = week[1] ?? addDays(mon, 1);
  const wed = week[2] ?? addDays(mon, 2);
  const thu = week[3] ?? addDays(mon, 3);
  const fri = week[4] ?? addDays(mon, 4);

  return [
    {
      id: "apt-101",
      clinicianId: "doc-elena",
      patientName: "Camila Herrera",
      title: "Annual Preventive Physical",
      type: "consultation",
      status: "checked-in",
      date: today,
      startMinutes: 9 * 60,
      durationMinutes: 60,
      notes: "Lab panel results ready for review.",
    },
    {
      id: "apt-102",
      clinicianId: "doc-elena",
      patientName: "Daniel Brooks",
      title: "Hypertension Medication Follow-Up",
      type: "follow-up",
      status: "scheduled",
      date: today,
      startMinutes: 11 * 60,
      durationMinutes: 30,
      notes: "Evaluate 30-day blood pressure log.",
    },
    {
      id: "apt-103",
      clinicianId: "doc-elena",
      patientName: "Hannah Park",
      title: "Metabolic Screening Review",
      type: "consultation",
      status: "scheduled",
      date: today,
      startMinutes: 14 * 60,
      durationMinutes: 45,
    },
    {
      id: "apt-201",
      clinicianId: "doc-marcus",
      patientName: "Robert Alvarez",
      title: "Echocardiogram Review",
      type: "procedure",
      status: "completed",
      date: today,
      startMinutes: 8 * 60 + 30,
      durationMinutes: 60,
      notes: "Baseline ECG compared with Q3 scan.",
    },
    {
      id: "apt-202",
      clinicianId: "doc-marcus",
      patientName: "Claire Bennett",
      title: "Post-Op Cardiac Clearance",
      type: "follow-up",
      status: "checked-in",
      date: today,
      startMinutes: 10 * 60 + 30,
      durationMinutes: 45,
    },
    {
      id: "apt-203",
      clinicianId: "doc-marcus",
      patientName: "Mateo Silva",
      title: "Stress Test Consultation",
      type: "consultation",
      status: "scheduled",
      date: today,
      startMinutes: 13 * 60 + 30,
      durationMinutes: 60,
    },
    {
      id: "apt-301",
      clinicianId: "doc-sofia",
      patientName: "Lucas Rivera",
      title: "6-Month Wellness Check",
      type: "consultation",
      status: "scheduled",
      date: today,
      startMinutes: 9 * 60 + 30,
      durationMinutes: 45,
    },
    {
      id: "apt-302",
      clinicianId: "doc-sofia",
      patientName: "Maya Patel",
      title: "Allergy Care Plan Update",
      type: "follow-up",
      status: "scheduled",
      date: today,
      startMinutes: 12 * 60,
      durationMinutes: 30,
    },
    {
      id: "apt-401",
      clinicianId: "doc-david",
      patientName: "Noah Goldstein",
      title: "Remote Symptom Triage",
      type: "telehealth",
      status: "checked-in",
      date: today,
      startMinutes: 10 * 60,
      durationMinutes: 30,
    },
    {
      id: "apt-402",
      clinicianId: "doc-david",
      patientName: "Valeria Mendoza",
      title: "Prescription Renewal Video Call",
      type: "telehealth",
      status: "scheduled",
      date: today,
      startMinutes: 15 * 60,
      durationMinutes: 30,
    },
    // Additional week appointments for rich Week View
    {
      id: "apt-501",
      clinicianId: "doc-elena",
      patientName: "Owen Gallagher",
      title: "Lipid Panel Consultation",
      type: "consultation",
      status: "scheduled",
      date: mon === today ? tue : mon,
      startMinutes: 10 * 60,
      durationMinutes: 45,
    },
    {
      id: "apt-502",
      clinicianId: "doc-marcus",
      patientName: "Isabella Rossi",
      title: "Holter Monitor Debrief",
      type: "follow-up",
      status: "scheduled",
      date: wed === today ? thu : wed,
      startMinutes: 11 * 60 + 30,
      durationMinutes: 45,
    },
    {
      id: "apt-503",
      clinicianId: "doc-sofia",
      patientName: "Ethan Kim",
      title: "Immunization Schedule Visit",
      type: "procedure",
      status: "scheduled",
      date: fri === today ? thu : fri,
      startMinutes: 9 * 60,
      durationMinutes: 30,
    },
    {
      id: "apt-504",
      clinicianId: "doc-david",
      patientName: "Priya Nair",
      title: "Telehealth Follow-Up",
      type: "telehealth",
      status: "scheduled",
      date: tue === today ? wed : tue,
      startMinutes: 14 * 60 + 30,
      durationMinutes: 30,
    },
  ];
}

// Keep singleton store across hot reloads in dev mode
const globalStore = globalThis as unknown as {
  __cadenceAppointments?: Appointment[];
};

export function getAppointmentsStore(): Appointment[] {
  if (!globalStore.__cadenceAppointments) {
    globalStore.__cadenceAppointments = createSeedAppointments();
  }
  return globalStore.__cadenceAppointments;
}

export function resetAppointmentsStore(): Appointment[] {
  globalStore.__cadenceAppointments = createSeedAppointments();
  return globalStore.__cadenceAppointments;
}
