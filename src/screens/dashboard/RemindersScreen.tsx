import { useState } from "react";
import { Modal, Pressable, ScrollView, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppSelector } from "../../store/hooks";
import { useReminders } from "../../features/reminders/useReminders";
import {
  frequencyLabel,
  frequencySpec,
} from "../../features/reminders/frequencyTimes";
import {
  ALERT_STYLES,
  type AlertStyle,
  type MedicationCourse,
} from "../../features/reminders/reminders.types";
import {
  Body,
  BodyStrong,
  Caption,
  Label,
  Title,
} from "../../components/ui/Typography";
import Button from "../../components/ui/Button";
import { BackButton } from "../../components/ui/Blocks";
import { Skeleton } from "../../components/ui/Skeleton";
import toast from "../../utils/toast";
import InfoPrimaryIcon from "../../../assets/icons/info-primary.svg";

/**
 * Explains Gentle / Alert / Alarm, and lets the patient hear & feel each one
 * with "Try it" (fires a sample notification in ~2s). The demo matters: words
 * like "loud" or "bypasses Do Not Disturb" only land once you experience them.
 */
function AlertStyleInfoSheet({
  visible,
  onClose,
  onTry,
}: {
  visible: boolean;
  onClose: () => void;
  onTry: (style: AlertStyle) => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable className="flex-1 justify-end bg-black/40" onPress={onClose}>
        <Pressable
          className="max-h-[80%] rounded-t-2xl bg-white pb-6"
          onPress={() => {}}
        >
          <View className="border-b border-line px-5 py-4">
            <BodyStrong>How reminders alert you</BodyStrong>
            <Caption>
              Tap "Try it" to hear and feel each one. Lock your phone first to
              get the full effect.
            </Caption>
          </View>
          <ScrollView className="px-5 py-3">
            <View className="gap-3">
              {ALERT_STYLES.map((s) => (
                <View
                  key={s.value}
                  className="gap-2 rounded-2xl border border-line p-4"
                >
                  <View className="flex-row items-center justify-between">
                    <BodyStrong>{s.label}</BodyStrong>
                    <Pressable
                      onPress={() => onTry(s.value)}
                      accessibilityRole="button"
                      accessibilityLabel={`Try the ${s.label} alert`}
                      className="rounded-full border border-primary bg-primary-soft px-3.5 py-1.5"
                    >
                      <Label>Try it</Label>
                    </Pressable>
                  </View>
                  <Body>{s.detail}</Body>
                </View>
              ))}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Three chips: Gentle / Alert / Alarm, with an info button for an explainer. */
function AlertStylePicker({
  value,
  onChange,
  onInfo,
}: {
  value: AlertStyle;
  onChange: (s: AlertStyle) => void;
  onInfo?: () => void;
}) {
  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        {ALERT_STYLES.map((s) => {
          const active = s.value === value;
          return (
            <Pressable
              key={s.value}
              onPress={() => onChange(s.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              className={`flex-1 items-center rounded-xl border px-2 py-2.5 ${
                active
                  ? "border-primary bg-primary-soft"
                  : "border-line bg-surface"
              }`}
            >
              <Label>{s.label}</Label>
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row items-center justify-between gap-2">
        <Caption>{ALERT_STYLES.find((s) => s.value === value)?.hint}</Caption>
        {onInfo && (
          <Pressable
            onPress={onInfo}
            accessibilityRole="button"
            accessibilityLabel="What do Gentle, Alert and Alarm mean?"
            hitSlop={8}
            className="flex-row items-center gap-1"
          >
            <InfoPrimaryIcon width={15} height={15} />
            <Label>What's this?</Label>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** The times (patient override or the frequency default) for a course. */
function courseTimes(course: MedicationCourse, override?: string[]): string[] {
  if (override && override.length > 0) return override;
  return frequencySpec(course.frequency).times;
}

function CourseRow({
  course,
  enabled,
  times,
  alertStyle,
  onToggle,
  onAlertStyle,
}: {
  course: MedicationCourse;
  enabled: boolean;
  times: string[];
  alertStyle: AlertStyle;
  onToggle: (v: boolean) => void;
  onAlertStyle: (s: AlertStyle) => void;
}) {
  return (
    <View className="gap-2 border-b border-line px-5 py-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-0.5">
          <BodyStrong numberOfLines={2}>{course.label}</BodyStrong>
          <Caption>
            {frequencyLabel(course.frequency)}
            {course.durationDays > 0 ? ` · ${course.durationDays} days` : ""}
          </Caption>
        </View>
        {course.asNeeded ? (
          <View className="rounded-full bg-primary-soft px-2.5 py-1">
            <Caption>When needed</Caption>
          </View>
        ) : (
          <Switch
            value={enabled}
            onValueChange={onToggle}
            trackColor={{ true: "#198079", false: "#cbd5e1" }}
            thumbColor="#ffffff"
          />
        )}
      </View>

      {!course.asNeeded && enabled && times.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5">
          {times.map((hhmm) => (
            <View key={hhmm} className="rounded-lg bg-primary-soft px-2.5 py-1">
              <Caption>{hhmm}</Caption>
            </View>
          ))}
        </View>
      )}

      {course.instructions ? <Caption>{course.instructions}</Caption> : null}

      {!course.asNeeded && enabled && (
        <View className="mt-1">
          <AlertStylePicker value={alertStyle} onChange={onAlertStyle} />
        </View>
      )}
    </View>
  );
}

export default function RemindersScreen({ onBack }: { onBack: () => void }) {
  const { token, profile } = useAppSelector((s) => s.patientAuth);
  const patientId = profile?.id ?? null;
  const {
    loading,
    permission,
    prefs,
    courses,
    requestPermission,
    previewAlert,
    setGlobalEnabled,
    setGlobalAlertStyle,
    setCourseEnabled,
    setCourseAlertStyle,
  } = useReminders(token, patientId);

  const [infoOpen, setInfoOpen] = useState(false);

  const handleTry = async (style: AlertStyle) => {
    const ok = await previewAlert(style);
    if (ok) {
      toast.success("Watch for the reminder in a moment");
    } else {
      toast.error("Turn on notifications to try this");
    }
  };

  const schedulable = courses.filter((c) => c.schedulable || c.asNeeded);

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 border-b border-line bg-surface px-5 pb-3 pt-2">
        <BackButton onPress={onBack} label="Back" />
        <Title>Medication reminders</Title>
      </View>

      <ScrollView contentContainerClassName="gap-4 p-5">
        {/* Permission / master switch */}
        {permission !== "granted" ? (
          <View className="gap-3 rounded-[20px] border border-primary-line bg-primary-soft p-5">
            <BodyStrong>Get reminded to take your medicine</BodyStrong>
            <Body>
              Turn on notifications and the app will remind you at each dose
              time, for as many days as the doctor prescribed. Reminders stay on
              your phone — nothing is shared.
            </Body>
            <Button
              text="Turn on reminders"
              onPress={async () => {
                const ok = await requestPermission();
                if (ok) setGlobalEnabled(true);
              }}
            />
          </View>
        ) : (
          <View className="flex-row items-center justify-between rounded-[20px] border border-line bg-surface px-5 py-4">
            <View className="flex-1 pr-3">
              <BodyStrong>All reminders</BodyStrong>
              <Caption>Turn every medication reminder on or off.</Caption>
            </View>
            <Switch
              value={prefs.enabled}
              onValueChange={setGlobalEnabled}
              trackColor={{ true: "#198079", false: "#cbd5e1" }}
              thumbColor="#ffffff"
            />
          </View>
        )}

        {/* Default alert style — how reminders sound/vibrate */}
        {permission === "granted" && prefs.enabled && (
          <View className="gap-2.5 rounded-[20px] border border-line bg-surface p-5">
            <BodyStrong>How reminders alert you</BodyStrong>
            <Caption>
              The default for every medicine. You can change it per medicine
              below.
            </Caption>
            <AlertStylePicker
              value={prefs.alertStyle}
              onChange={setGlobalAlertStyle}
              onInfo={() => setInfoOpen(true)}
            />
          </View>
        )}

        {/* Courses */}
        <View className="overflow-hidden rounded-[20px] border border-line bg-surface">
          <View className="px-5 pb-1 pt-4">
            <BodyStrong>Your medicines</BodyStrong>
          </View>
          {loading ? (
            <View>
              {[0, 1].map((i) => (
                <View key={i} className="gap-2 border-b border-line px-5 py-4">
                  <View className="flex-row items-center justify-between">
                    <Skeleton height={16} width="55%" radius={6} />
                    <Skeleton height={28} width={48} radius={14} />
                  </View>
                  <Skeleton height={12} width="35%" radius={6} />
                </View>
              ))}
            </View>
          ) : schedulable.length === 0 ? (
            <View className="px-5 py-8">
              <Label>No current medications</Label>
              <Caption>
                When a doctor prescribes medicine, it will show here with its
                reminder times.
              </Caption>
            </View>
          ) : (
            schedulable.map((c) => {
              const pref = prefs.courses[c.id];
              const enabled =
                prefs.enabled && (pref?.enabled ?? true) && c.schedulable;
              return (
                <CourseRow
                  key={c.id}
                  course={c}
                  enabled={enabled}
                  times={courseTimes(c, pref?.times)}
                  alertStyle={pref?.alertStyle ?? prefs.alertStyle}
                  onToggle={(v) => setCourseEnabled(c.id, v)}
                  onAlertStyle={(s) => setCourseAlertStyle(c.id, s)}
                />
              );
            })
          )}
        </View>

        <Caption>
          Reminders are set on this phone only. If you change phones, open this
          screen again to set them up.
        </Caption>
      </ScrollView>

      <AlertStyleInfoSheet
        visible={infoOpen}
        onClose={() => setInfoOpen(false)}
        onTry={handleTry}
      />
    </SafeAreaView>
  );
}
