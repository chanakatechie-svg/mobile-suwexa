import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  View,
  type DimensionValue,
  type ViewStyle,
} from "react-native";

/**
 * A shimmering placeholder block — the modern "content is loading" look, in
 * place of a spinner. Pulses its opacity smoothly, respects the shape you give
 * it, and tints with the brand neutral so it sits on the app's surfaces.
 *
 * Uses React Native's built-in Animated (no native-arch dependency), so it
 * works the same in Expo Go and in a build.
 *
 *   <Skeleton className="h-4 w-32 rounded-md" />
 *   <Skeleton height={200} radius={20} />
 */
export function Skeleton({
  className,
  height,
  width,
  radius = 12,
  style,
}: {
  className?: string;
  height?: DimensionValue;
  width?: DimensionValue;
  radius?: number;
  style?: ViewStyle;
}) {
  const pulse = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.5,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const sizeStyle: ViewStyle = {
    ...(height !== undefined ? { height } : null),
    ...(width !== undefined ? { width } : null),
    ...(radius !== undefined ? { borderRadius: radius } : null),
  };

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={className}
      style={[
        { backgroundColor: "#e2e8f0" },
        sizeStyle,
        style,
        { opacity: pulse },
      ]}
    />
  );
}

/** A couple of skeleton lines, for text blocks. */
export function SkeletonLines({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <View className={className} style={{ gap: 8 }}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          height={12}
          radius={6}
          width={i === lines - 1 ? "60%" : "100%"}
        />
      ))}
    </View>
  );
}

export default Skeleton;
