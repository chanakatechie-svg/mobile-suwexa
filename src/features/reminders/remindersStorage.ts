/**
 * Local-only storage for reminder preferences, keyed per patient identity.
 * Prefs are conveniences (on/off, custom times), not sensitive data, so
 * AsyncStorage is fine (tokens live in SecureStore). Nothing here leaves the
 * device.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_PREFS, type ReminderPrefs } from "./reminders.types";

const keyFor = (patientId: string) => `reminders:prefs:${patientId}`;

export async function loadPrefs(patientId: string): Promise<ReminderPrefs> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(patientId));
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<ReminderPrefs>;
    return {
      enabled: parsed.enabled ?? DEFAULT_PREFS.enabled,
      alertStyle: parsed.alertStyle ?? DEFAULT_PREFS.alertStyle,
      courses: parsed.courses ?? {},
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function savePrefs(
  patientId: string,
  prefs: ReminderPrefs,
): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(patientId), JSON.stringify(prefs));
  } catch {
    /* best-effort; a failed save just means defaults next launch */
  }
}
