/**
 * Frequency → default dose times (Asia/Colombo), and how many times a day each
 * frequency means. See docs/medication-reminders.feature.md §4.
 *
 * Times are "HH:mm" 24h strings. SOS / PRN / STAT have no schedule.
 */

export interface FrequencySpec {
  /** Times per day for scheduling (0 = as-needed / one-off, no alarm). */
  perDay: number;
  /** Default "HH:mm" times; empty when not scheduled. */
  times: string[];
  /** As-needed: listed in the UI but never alarms. */
  asNeeded: boolean;
}

const SPECS: Record<string, FrequencySpec> = {
  OD: { perDay: 1, times: ["08:00"], asNeeded: false },
  BD: { perDay: 2, times: ["08:00", "20:00"], asNeeded: false },
  TDS: { perDay: 3, times: ["08:00", "14:00", "20:00"], asNeeded: false },
  QDS: {
    perDay: 4,
    times: ["08:00", "13:00", "17:00", "21:00"],
    asNeeded: false,
  },
  HS: { perDay: 1, times: ["21:00"], asNeeded: false },
  AC: { perDay: 3, times: ["07:30", "12:30", "18:30"], asNeeded: false },
  PC: { perDay: 3, times: ["08:30", "13:30", "19:30"], asNeeded: false },
  // As-needed and one-off: shown, never alarmed.
  SOS: { perDay: 0, times: [], asNeeded: true },
  PRN: { perDay: 0, times: [], asNeeded: true },
  STAT: { perDay: 0, times: [], asNeeded: false },
};

/** Normalise a free-text frequency ("tds", "T.D.S", "BD ") to a key. */
export function normaliseFrequency(freq: string): string {
  return (freq || "").toUpperCase().replace(/[^A-Z]/g, "");
}

/**
 * The spec for a frequency. Unknown frequencies fall back to once-daily at 8am
 * rather than silently dropping the drug, so a patient still gets reminded.
 */
export function frequencySpec(freq: string): FrequencySpec {
  const key = normaliseFrequency(freq);
  return SPECS[key] ?? { perDay: 1, times: ["08:00"], asNeeded: false };
}

/** Human label for a frequency, for the reminders list. */
export function frequencyLabel(freq: string): string {
  const key = normaliseFrequency(freq);
  const labels: Record<string, string> = {
    OD: "Once a day",
    BD: "Twice a day",
    TDS: "Three times a day",
    QDS: "Four times a day",
    HS: "At night",
    AC: "Before meals",
    PC: "After meals",
    SOS: "When needed",
    PRN: "When needed",
    STAT: "Once, immediately",
  };
  return labels[key] ?? freq;
}
