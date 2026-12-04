import { Platform, View, type ViewProps } from "react-native";
import { BlurView } from "expo-blur";
import type { ReactNode } from "react";

/**
 * A frosted-glass card, matching the web dashboard's `.glass-card`:
 * a translucent white fill over a real backdrop blur, a soft shadow and a
 * 1px light inner border. On iOS this uses the native blur (the look of
 * modern iOS surfaces); Android has no live backdrop blur, so it falls back
 * to a near-opaque white card with the same shadow and border — the content
 * stays legible either way.
 *
 * Web glass-card reference (frontend-suwexa/src/styles/global.css):
 *   background: rgb(255 255 255 / 0.72)
 *   border:     1px solid rgb(255 255 255 / 0.7)
 *   box-shadow: 0 8px 32px -12px rgb(15 23 42 / 0.14), inset 0 1px 0 …
 *   backdrop-filter: blur(18px) saturate(160%)
 */
export function GlassCard({
  children,
  className = "",
  intensity = 40,
  style,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  /** iOS blur strength (0–100). The web uses ~18px blur; 40 reads similarly. */
  intensity?: number;
} & ViewProps) {
  const shadow = {
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 6,
  };

  // The rounded clip + border live on an outer wrapper so the blur cannot
  // bleed past the corners.
  const frame = `overflow-hidden rounded-3xl border border-white/70 ${className}`;

  if (Platform.OS === "ios") {
    return (
      <View className={frame} style={[shadow, style]} {...rest}>
        <BlurView
          intensity={intensity}
          tint="light"
          style={{ flex: 1, backgroundColor: "rgba(255,255,255,0.55)" }}
        >
          {children}
        </BlurView>
      </View>
    );
  }

  // Android / web: no live backdrop blur — a solid-enough glass tint.
  return (
    <View className={`${frame} bg-white/90`} style={[shadow, style]} {...rest}>
      {children}
    </View>
  );
}

export default GlassCard;
