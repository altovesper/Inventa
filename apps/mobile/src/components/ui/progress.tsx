import * as ProgressPrimitive from "@rn-primitives/progress";
import { Platform, View } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useDerivedValue, withSpring } from "react-native-reanimated";
import { cn } from "@/lib/utils";

// From React Native Reusables (progress.tsx): spring on native, CSS
// transition on web.
function Progress({ className, value, indicatorClassName, ...props }: React.ComponentProps<typeof ProgressPrimitive.Root> & { indicatorClassName?: string }) {
  return (
    <ProgressPrimitive.Root className={cn("bg-secondary relative h-1.5 w-full overflow-hidden rounded-[1px]", className)} {...props}>
      <Indicator value={value} className={indicatorClassName} />
    </ProgressPrimitive.Root>
  );
}

type IndicatorProps = { value: number | undefined | null; className?: string };

function WebIndicator({ value, className }: IndicatorProps) {
  return (
    <View className={cn("bg-primary h-full w-full flex-1 transition-all", className)} style={{ transform: [{ translateX: `-${100 - (value ?? 0)}%` }] }}>
      <ProgressPrimitive.Indicator className="h-full w-full" />
    </View>
  );
}

function NativeIndicator({ value, className }: IndicatorProps) {
  const progress = useDerivedValue(() => value ?? 0);
  const indicator = useAnimatedStyle(
    () => ({ width: withSpring(`${interpolate(progress.value, [0, 100], [1, 100], Extrapolation.CLAMP)}%`, { overshootClamping: true }) }),
    [value],
  );
  return (
    <ProgressPrimitive.Indicator asChild>
      <Animated.View style={indicator} className={cn("bg-primary h-full", className)} />
    </ProgressPrimitive.Indicator>
  );
}

const Indicator = Platform.OS === "web" ? WebIndicator : NativeIndicator;

export { Progress };
