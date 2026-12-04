# Feature spec — Medication Reminders

**Status:** v1 BUILT (2026-12-04) — `src/features/reminders/` + RemindersScreen,
wired into the dashboard. Not yet verified on a physical device.
**Project:** `mobile-suwexa` (patient app).

> When a patient is prescribed drugs, the app reminds them to take each dose at
> the right times, for the right number of days — on the phone, offline, with no
> patient data leaving the device.

---

## 1. Goal & scope

**In scope (v1)**
- Turn each prescribed drug (name, strength, frequency, duration, instructions)
  from the patient's own procedures into scheduled local reminders.
- Default dose times per frequency, which the patient can adjust.
- A reminders screen listing active courses with next-dose time and days left.
- Per-drug and global on/off.
- Reminders stop automatically when the course's duration ends.

**Out of scope (v1 — note for later)**
- "Mark as taken" adherence tracking / logs.
- Push notifications from the server (these are *local* only — see §3).
- Refill reminders, caregiver alerts, snooze analytics.
- Changing the prescription (read-only; the clinic owns it).

**Non-goals**
- No new patient data sent to the backend. No health data leaves the phone.

---

## 2. The data already exists

`GET /patient-auth/profile/me/procedures` already returns the patient's
procedures with their `drugs` relation joined. Each drug carries everything a
reminder needs:

| Field | Use |
|---|---|
| `name`, `strength`, `brandName` | what to show ("Amoxicillin 500mg") |
| `frequency` | `OD / BD / TDS / QDS / SOS / STAT / HS / AC / PC` → how many times a day |
| `duration` | course length in **days** |
| `instructions` | e.g. "after meals" — shown on the reminder |
| procedure `issuedAt` / `createdAt` | the **start date** the course counts from |

So v1 needs **no backend change** — the app already has the raw material.
(The app currently types `procedures` as `unknown[]` in `patientAuthSlice`;
part of this work is giving it a real type.)

---

## 3. Approach: local scheduled notifications (not push)

Use **`expo-notifications`** to schedule notifications *on the device*. Why this,
not server push:

- **Works offline** — a patient at home with no data still gets reminded.
- **No backend, no push tokens, no FCM/APNs setup** — cheapest to build and run.
- **Privacy / PDPA** — no "patient X takes drug Y at 8am" leaves the phone;
  nothing new is stored server-side. This matters for health data.
- Reminders are deterministic (fixed times for N days), which is exactly what
  local scheduled notifications are for.

Trade-off: reminders are scoped to one device; if the patient reinstalls or
switches phones, the app re-derives them from the procedure list on next login.
That's acceptable for v1 and avoids a server dependency.

---

## 4. Frequency → default times

Map each frequency to sensible Sri-Lanka-day default times. The patient can edit
per course; store their override locally.

| Frequency | Meaning | Default times |
|---|---|---|
| OD | once daily | 08:00 |
| BD | twice daily | 08:00, 20:00 |
| TDS | three times daily | 08:00, 14:00, 20:00 |
| QDS | four times daily | 08:00, 13:00, 17:00, 21:00 |
| HS | at night | 21:00 |
| AC | before meals | 07:30, 12:30, 18:30 |
| PC | after meals | 08:30, 13:30, 19:30 |
| SOS / PRN | as needed | **no schedule** — show as "when needed", no alarm |
| STAT | immediately, once | no recurring reminder |

Times are display/scheduling values in Asia/Colombo (the app's timezone).

---

## 5. User flow

1. After login, the app fetches the patient's procedures (already happens).
2. A **"Reminders"** entry on the dashboard shows active medication courses.
3. First time, a one-tap **"Turn on reminders"** that asks for the OS
   notification permission (`expo-notifications` permission prompt).
4. For each schedulable drug, reminders are scheduled from its start date for
   `duration` days at the frequency's times.
5. The patient can:
   - toggle a whole course off,
   - adjust that course's times,
   - turn all reminders off.
6. At each dose time the OS shows: **"Time for Amoxicillin 500mg"**, body =
   instructions ("after meals") + which clinic prescribed it.
7. When a course's last day passes, its reminders are already spent (no reschedule).

Everything is visible at rest — the reminders screen opens showing the active
courses, not an empty shell.

---

## 6. Implementation outline

**New files (proposed)**
```
src/features/reminders/
  reminders.types.ts        // Course, DoseTime, ReminderPrefs types
  frequencyTimes.ts         // frequency → default times map (§4)
  schedule.ts               // pure: procedures → planned dose datetimes
  useReminders.ts           // hook: permission, (re)schedule, prefs, cancel
  remindersStorage.ts       // AsyncStorage: per-course on/off + custom times
src/screens/dashboard/RemindersScreen.tsx   // the list + toggles UI
```

**Dependency**
- `npx expo install expo-notifications` (SDK-matched). Android needs a
  notification channel; iOS needs the permission request. Add the config plugin
  to `app.json` if the install prompts for it.

**Scheduling logic (`schedule.ts`, pure & unit-testable)**
- Input: the procedures list + the patient's per-course prefs.
- For each drug: skip `SOS/PRN/STAT`; else for each day `0..duration-1` from the
  start date, for each frequency time, produce a `{ drugId, fireAt, title, body }`.
- Drop any `fireAt` already in the past (e.g. a course started yesterday).
- The hook diffs planned vs currently-scheduled and only schedules the delta, so
  re-opening the app doesn't duplicate alarms.

**Re-scheduling triggers**
- On login / when the procedure list refreshes (a new prescription appears).
- When the patient edits a course's times or toggles it.
- Cancel-all + reschedule is the simplest correct approach for v1.

**State**
- Local only: `AsyncStorage` holds `{ [courseId]: { enabled, times } }` and a
  global `remindersEnabled`. No Redux persistence of health data beyond what the
  app already keeps.

---

## 7. Edge cases to handle

- **Permission denied** → show the courses, but a clear "notifications are off,
  enable in Settings" banner; never silently fail.
- **Course already finished** when first seen → no reminders, show as past.
- **Course started mid-day** → only schedule remaining times today onward.
- **Many drugs** → OS limits scheduled notifications (iOS ~64 pending). Cap by
  scheduling only the next N days rolling, and top up on app open.
- **Timezone** → schedule in Asia/Colombo like the rest of the app
  (`utils/datetime`), not device-local assumptions.
- **SOS/PRN** → listed as "take when needed", explicitly no alarm.
- **Account switch** (multi-clinic patient) → reminders are per patient identity;
  clear and rebuild on switch.

---

## 8. Verification

- Unit-test `schedule.ts` (pure): BD over 3 days from a known start = 6 doses at
  the right datetimes; past doses dropped; SOS yields none.
- `npm run typecheck` clean, `npx expo-doctor` passes.
- On a real device: schedule a course a minute out and confirm the OS
  notification fires with the right text (notifications can't be verified from
  CI — needs a device).

---

## 9. Open decisions (confirm before building)

1. **Default times** — are the §4 times right for Sri Lankan clinics, or should
   8am/2pm/8pm differ?
2. **"Mark as taken"** — v1 reminder-only, or include a simple taken/skipped tap
   now? (Taken-tracking is a bigger feature; recommend v2.)
3. **Who turns it on** — auto-schedule on first login (after permission), or
   strictly opt-in per course?
4. **Backend adherence** — should "taken" data ever go to the clinic later?
   (That WOULD add patient data server-side — a PDPA decision, not v1.)

---

## 10. Why this is cost-effective

No server, no push infrastructure, no new stored health data, no recurring cost.
The data is already on the device; the feature is a pure client-side scheduler
over it. It can ship as one self-contained `src/features/reminders/` module with
one screen, and degrades gracefully (shows the list even if notifications are
off).
