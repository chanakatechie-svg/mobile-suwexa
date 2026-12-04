/**
 * The one place the reminders feature touches expo-notifications and the OS.
 * Loads the patient's procedures into courses, applies local prefs, requests
 * the notification permission, and (re)schedules the device's local
 * notifications so they match the plan. Everything stays on the device.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { patientAuthApi } from "../../services/api/patientAuth.api";
import type {
  AlertStyle,
  MedicationCourse,
  PatientProcedure,
  PlannedDose,
  ReminderPrefs,
} from "./reminders.types";
import { DEFAULT_PREFS } from "./reminders.types";
import { toCourses, activeCourses, plannedDoses } from "./schedule";
import { loadPrefs, savePrefs } from "./remindersStorage";

export type PermissionState = "unknown" | "granted" | "denied";

/** One Android notification channel per alert style. */
const CHANNEL: Record<AlertStyle, string> = {
  gentle: "med-reminders-gentle",
  alert: "med-reminders-alert",
  alarm: "med-reminders-alarm",
};

/** Foreground behaviour: still show the alert when the app is open. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Create the three Android channels. On Android a channel's importance, sound,
 * vibration and Do-Not-Disturb bypass are fixed at creation and cannot be
 * changed later by the app (the user can, in system settings) — so we make one
 * channel per style and route each dose to the right one.
 */
async function ensureAndroidChannels() {
  if (Platform.OS !== "android") return;
  const I = Notifications.AndroidImportance;
  const USAGE = Notifications.AndroidAudioUsage;

  await Notifications.setNotificationChannelAsync(CHANNEL.gentle, {
    name: "Medication reminders — gentle",
    importance: I.DEFAULT,
    sound: "default",
    vibrationPattern: [0, 250],
    enableVibrate: true,
  });
  await Notifications.setNotificationChannelAsync(CHANNEL.alert, {
    name: "Medication reminders — alert",
    importance: I.HIGH,
    sound: "default",
    vibrationPattern: [0, 400, 200, 400],
    enableVibrate: true,
  });
  await Notifications.setNotificationChannelAsync(CHANNEL.alarm, {
    name: "Medication reminders — alarm",
    importance: I.MAX,
    sound: "default",
    // Play on the ALARM audio stream so it rings even when the phone is on
    // silent, and ask to bypass Do Not Disturb (the user can still revoke it).
    audioAttributes: { usage: USAGE.ALARM },
    bypassDnd: true,
    vibrationPattern: [0, 700, 300, 700, 300, 700],
    enableVibrate: true,
  });
}

/**
 * Platform-specific content + Android channel for a dose's alert style. On
 * Android the alert strength is carried by the channel (set on the trigger);
 * on iOS by the interruption level + sound on the content.
 */
/** The platform content + Android channel for a given alert style and text. */
function contentForStyle(
  style: AlertStyle,
  title: string,
  body: string,
): { content: Notifications.NotificationContentInput; channelId?: string } {
  const base = { title, body: body || "Time for your medication." };
  if (Platform.OS === "android") {
    return { content: base, channelId: CHANNEL[style] };
  }
  // iOS: interruption level + sound. 'critical' needs a special Apple
  // entitlement, so the loudest we can ship without one is 'timeSensitive'
  // with the ringtone sound; it still breaks through Focus/most silencing.
  const ios: Record<
    AlertStyle,
    { interruptionLevel: "active" | "timeSensitive"; sound: string }
  > = {
    gentle: { interruptionLevel: "active", sound: "default" },
    alert: { interruptionLevel: "timeSensitive", sound: "default" },
    alarm: { interruptionLevel: "timeSensitive", sound: "defaultRingtone" },
  };
  return { content: { ...base, ...ios[style] } };
}

function contentFor(dose: PlannedDose) {
  return contentForStyle(dose.alertStyle, dose.title, dose.body);
}

export function useReminders(token: string | null, patientId: string | null) {
  const [courses, setCourses] = useState<MedicationCourse[]>([]);
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_PREFS);
  const [permission, setPermission] = useState<PermissionState>("unknown");
  const [loading, setLoading] = useState(false);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const coursesRef = useRef(courses);
  coursesRef.current = courses;

  // ── Load procedures → courses, and stored prefs ──────────────────────────
  const load = useCallback(async () => {
    if (!token || !patientId) return;
    setLoading(true);
    try {
      const [{ data }, stored, perm] = await Promise.all([
        patientAuthApi.getMyProcedures(token),
        loadPrefs(patientId),
        Notifications.getPermissionsAsync(),
      ]);
      const list: PatientProcedure[] = data?.data ?? data ?? [];
      setCourses(toCourses(list));
      setPrefs(stored);
      setPermission(perm.granted ? "granted" : "denied");
    } catch {
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, [token, patientId]);

  useEffect(() => {
    void load();
  }, [load]);

  // ── Reschedule: cancel everything we own, then schedule the plan ─────────
  const reschedule = useCallback(async () => {
    if (!patientId) return;
    const granted = permission === "granted";
    // Simplest correct approach: clear all and rebuild from the plan.
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    if (!granted || !prefsRef.current.enabled) return;
    await ensureAndroidChannels();
    const doses = plannedDoses(coursesRef.current, prefsRef.current);
    for (const dose of doses) {
      const { content, channelId } = contentFor(dose);
      await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: dose.fireAt,
          ...(channelId ? { channelId } : {}),
        },
      }).catch(() => {});
    }
  }, [patientId, permission]);

  // Re-plan whenever the inputs that define the plan change.
  useEffect(() => {
    void reschedule();
  }, [reschedule, courses, prefs]);

  // ── Actions ──────────────────────────────────────────────────────────────
  const requestPermission = useCallback(async () => {
    const res = await Notifications.requestPermissionsAsync();
    setPermission(res.granted ? "granted" : "denied");
    return res.granted;
  }, []);

  /**
   * Fire a one-off sample notification a couple of seconds out, so the patient
   * can hear and feel what a given alert style does before choosing it. Uses
   * the exact same channel/content as a real reminder. Asks for permission if
   * it isn't granted yet. Returns false if permission was refused.
   */
  const previewAlert = useCallback(
    async (style: AlertStyle): Promise<boolean> => {
      let granted = permission === "granted";
      if (!granted) {
        const res = await Notifications.requestPermissionsAsync();
        granted = res.granted;
        setPermission(granted ? "granted" : "denied");
      }
      if (!granted) return false;
      await ensureAndroidChannels();
      const { content, channelId } = contentForStyle(
        style,
        "Reminder preview",
        "This is how an alert will reach you.",
      );
      await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 2,
          ...(channelId ? { channelId } : {}),
        },
      }).catch(() => {});
      return true;
    },
    [permission],
  );

  const persist = useCallback(
    (next: ReminderPrefs) => {
      setPrefs(next);
      if (patientId) void savePrefs(patientId, next);
    },
    [patientId],
  );

  const setGlobalEnabled = useCallback(
    (enabled: boolean) => persist({ ...prefsRef.current, enabled }),
    [persist],
  );

  const setGlobalAlertStyle = useCallback(
    (alertStyle: AlertStyle) => persist({ ...prefsRef.current, alertStyle }),
    [persist],
  );

  const setCourseAlertStyle = useCallback(
    (courseId: string, alertStyle: AlertStyle) => {
      const existing = prefsRef.current.courses[courseId];
      persist({
        ...prefsRef.current,
        courses: {
          ...prefsRef.current.courses,
          [courseId]: {
            ...existing,
            enabled: existing?.enabled ?? true,
            alertStyle,
          },
        },
      });
    },
    [persist],
  );

  const setCourseEnabled = useCallback(
    (courseId: string, enabled: boolean) =>
      persist({
        ...prefsRef.current,
        courses: {
          ...prefsRef.current.courses,
          [courseId]: {
            ...prefsRef.current.courses[courseId],
            enabled,
          },
        },
      }),
    [persist],
  );

  const setCourseTimes = useCallback(
    (courseId: string, times: string[]) =>
      persist({
        ...prefsRef.current,
        courses: {
          ...prefsRef.current.courses,
          [courseId]: {
            enabled: prefsRef.current.courses[courseId]?.enabled ?? true,
            times,
          },
        },
      }),
    [persist],
  );

  return {
    loading,
    permission,
    prefs,
    courses: activeCourses(courses),
    requestPermission,
    previewAlert,
    setGlobalEnabled,
    setGlobalAlertStyle,
    setCourseEnabled,
    setCourseAlertStyle,
    setCourseTimes,
    refresh: load,
  };
}
