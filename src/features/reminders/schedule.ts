/**
 * Pure scheduling logic for medication reminders — no side effects, so it is
 * unit-testable. Turns the patient's procedures + their local prefs into
 * medication courses and the concrete dose notifications to schedule.
 *
 * All day maths is done in Asia/Colombo (UTC+5:30), like the rest of Suwexa,
 * regardless of the device's own timezone.
 */
import type {
  MedicationCourse,
  PatientProcedure,
  PlannedDose,
  ReminderPrefs,
} from "./reminders.types";
import { frequencySpec } from "./frequencyTimes";

const COLOMBO_OFFSET_MIN = 5 * 60 + 30; // +05:30

/** yyyy-mm-dd for a Date, in Colombo. */
export function colomboDateStr(d: Date): string {
  const shifted = new Date(d.getTime() + COLOMBO_OFFSET_MIN * 60_000);
  return shifted.toISOString().slice(0, 10);
}

/** Add `days` to a yyyy-mm-dd string, returning yyyy-mm-dd. */
function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** An absolute Date for a Colombo wall-clock yyyy-mm-dd + "HH:mm". */
export function colomboDateTime(dateStr: string, hhmm: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  // Build the instant that reads as this wall time in Colombo: take the UTC
  // for those fields, then subtract the offset.
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0);
  return new Date(utcMs - COLOMBO_OFFSET_MIN * 60_000);
}

/** Flatten procedures into one course per prescribed drug line. */
export function toCourses(procedures: PatientProcedure[]): MedicationCourse[] {
  const courses: MedicationCourse[] = [];
  for (const proc of procedures ?? []) {
    const start = colomboDateStr(new Date(proc.issuedAt ?? proc.createdAt));
    for (const drug of proc.drugs ?? []) {
      const spec = frequencySpec(drug.frequency);
      const duration = Math.max(0, Math.floor(drug.duration ?? 0));
      const schedulable = spec.perDay > 0 && duration > 0;
      courses.push({
        id: `${proc.id}:${drug.id}`,
        procedureId: proc.id,
        drugId: drug.id,
        label: `${drug.name}${drug.strength ? ` ${drug.strength}` : ""}`,
        brandName: drug.brandName ?? null,
        frequency: drug.frequency,
        perDay: spec.perDay,
        durationDays: duration,
        instructions: drug.instructions ?? null,
        clinicName: proc.clinicName ?? null,
        startDate: start,
        endDate: duration > 0 ? addDays(start, duration - 1) : start,
        schedulable,
        asNeeded: spec.asNeeded,
      });
    }
  }
  return courses;
}

/**
 * The concrete dose notifications to schedule, given courses, the patient's
 * prefs, and "now". Only future doses for enabled, schedulable courses whose
 * course window has not ended are returned.
 *
 * `horizonDays` caps how far ahead we schedule, so the OS pending-notification
 * limit (iOS ~64) is never blown; the hook tops up on each app open.
 */
export function plannedDoses(
  courses: MedicationCourse[],
  prefs: ReminderPrefs,
  now: Date = new Date(),
  horizonDays = 14,
): PlannedDose[] {
  if (!prefs.enabled) return [];
  const doses: PlannedDose[] = [];
  const today = colomboDateStr(now);
  const horizonEnd = addDays(today, horizonDays);

  for (const c of courses) {
    if (!c.schedulable) continue;
    const pref = prefs.courses[c.id];
    if (pref && pref.enabled === false) continue;
    const times =
      pref?.times && pref.times.length > 0
        ? pref.times
        : frequencySpec(c.frequency).times;
    const alertStyle = pref?.alertStyle ?? prefs.alertStyle;

    for (let day = 0; day < c.durationDays; day++) {
      const dateStr = addDays(c.startDate, day);
      if (dateStr < today) continue; // whole past days
      if (dateStr > horizonEnd) break; // beyond the rolling window
      for (const hhmm of times) {
        const fireAt = colomboDateTime(dateStr, hhmm);
        if (fireAt.getTime() <= now.getTime()) continue; // past doses today
        doses.push({
          courseId: c.id,
          fireAt,
          title: `Time for ${c.label}`,
          body: [c.instructions, c.clinicName && `— ${c.clinicName}`]
            .filter(Boolean)
            .join(" "),
          alertStyle,
        });
      }
    }
  }
  return doses.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

/** Courses still running or upcoming (for the list), newest start first. */
export function activeCourses(
  courses: MedicationCourse[],
  now: Date = new Date(),
): MedicationCourse[] {
  const today = colomboDateStr(now);
  return courses
    .filter((c) => c.asNeeded || c.endDate >= today)
    .sort((a, b) => (a.startDate < b.startDate ? 1 : -1));
}
