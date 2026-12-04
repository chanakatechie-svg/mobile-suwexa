/**
 * Medication reminders — shared types. See
 * mobile-suwexa/docs/medication-reminders.feature.md.
 *
 * Reminders are derived entirely on the device from the patient's own
 * procedures; nothing here is sent to the server.
 */

/** A prescribed drug as the portal procedures API returns it. */
export interface PrescribedDrug {
  id: string;
  name: string;
  brandName?: string | null;
  strength: string;
  /** OD / BD / TDS / QDS / HS / AC / PC / SOS / PRN / STAT (free text). */
  frequency: string;
  /** Course length in days. 0 / missing = no schedulable course. */
  duration?: number | null;
  instructions?: string | null;
}

/** A procedure (visit) with its drugs, as returned to the patient. */
export interface PatientProcedure {
  id: string;
  diagnosis?: string | null;
  clinicName?: string | null;
  /** When the course starts counting from. */
  issuedAt?: string | null;
  createdAt: string;
  drugs: PrescribedDrug[];
}

/**
 * One medication course the app can remind about: a single drug from a single
 * procedure, flattened for scheduling and the reminders list.
 */
export interface MedicationCourse {
  /** Stable per drug line: `${procedureId}:${drugId}`. */
  id: string;
  procedureId: string;
  drugId: string;
  label: string; // "Amoxicillin 500mg"
  brandName?: string | null;
  frequency: string;
  /** Normalised times-per-day, 0 = as-needed (no schedule). */
  perDay: number;
  durationDays: number;
  instructions?: string | null;
  clinicName?: string | null;
  /** yyyy-mm-dd (Colombo) the course starts. */
  startDate: string;
  /** yyyy-mm-dd (Colombo) the last dose day, inclusive. */
  endDate: string;
  /** Whether this course is schedulable (perDay > 0 and durationDays > 0). */
  schedulable: boolean;
  /** As-needed drugs (SOS/PRN) are listed but never alarm. */
  asNeeded: boolean;
}

/** One planned dose notification. */
export interface PlannedDose {
  courseId: string;
  /** Absolute fire time. */
  fireAt: Date;
  title: string;
  body: string;
  /** Resolved alert style for this dose (course override, else global). */
  alertStyle: AlertStyle;
}

/**
 * How loudly a reminder alerts.
 *  - gentle: a normal notification (sound + banner).
 *  - alert:  loud, strong vibration, breaks through (time-sensitive / MAX).
 *  - alarm:  ringtone on the alarm audio stream, long vibration, bypasses Do
 *            Not Disturb — the closest thing to a real alarm.
 */
export type AlertStyle = "gentle" | "alert" | "alarm";

export const ALERT_STYLES: {
  value: AlertStyle;
  label: string;
  hint: string;
}[] = [
  { value: "gentle", label: "Gentle", hint: "A normal notification." },
  { value: "alert", label: "Alert", hint: "Loud sound and strong buzz." },
  {
    value: "alarm",
    label: "Alarm",
    hint: "Rings like an alarm, even on silent / Do Not Disturb.",
  },
];

export const DEFAULT_ALERT_STYLE: AlertStyle = "alert";

/** Per-course reminder preference, stored locally only. */
export interface CoursePref {
  /** Off = don't schedule this course. Default on. */
  enabled: boolean;
  /** Custom "HH:mm" times; absent = the frequency's defaults. */
  times?: string[];
  /** Per-course alert style; absent = the global default. */
  alertStyle?: AlertStyle;
}

/** All reminder prefs for one patient identity, stored locally. */
export interface ReminderPrefs {
  /** Global master switch. */
  enabled: boolean;
  /** Default alert style for every course that doesn't override it. */
  alertStyle: AlertStyle;
  /** Keyed by course id. */
  courses: Record<string, CoursePref>;
}

export const DEFAULT_PREFS: ReminderPrefs = {
  enabled: true,
  alertStyle: DEFAULT_ALERT_STYLE,
  courses: {},
};
