import { formatNumber } from "@inventa/domain";
import * as Haptics from "expo-haptics";
import { Check, CloudOff, Minus, Plus, RefreshCw, X } from "lucide-react-native";
import type { ComponentType, ReactNode } from "react";
import { Platform, Pressable, type PressableProps, StyleSheet, Text, type TextStyle, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "@/data/store";
import { color, font, hairline, radius, touch, type } from "@/theme";

export const tap = () => {
  if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
};
export const success = () => {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};
export const warn = () => {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
};

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export function Eyebrow({ children, tone = color.teal, style }: { children: ReactNode; tone?: string; style?: TextStyle }) {
  return <Text style={[type.eyebrow, { color: tone }, style]}>{children}</Text>;
}

export function Card({ children, style, accent }: { children: ReactNode; style?: ViewStyle; accent?: string }) {
  return (
    <View style={[s.card, style]}>
      {accent ? <View style={{ height: 4, backgroundColor: accent }} /> : null}
      {children}
    </View>
  );
}

export function Stamp({ label, fg, bg }: { label: string; fg: string; bg: string }) {
  return (
    <View style={[s.stamp, { borderColor: fg + "66", backgroundColor: bg }]}>
      <Text style={[s.stampText, { color: fg }]}>{label}</Text>
    </View>
  );
}

type Variant = "primary" | "secondary" | "danger" | "quiet";

export function Button({
  label,
  onPress,
  variant = "primary",
  icon: Icon,
  disabled,
  style,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconType;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
}) {
  const palette = {
    primary: { bg: color.teal, fg: color.white, border: color.teal, pressed: color.pine },
    secondary: { bg: color.sheet, fg: color.ink, border: color.ink, pressed: color.paper },
    danger: { bg: color.rust, fg: color.white, border: color.rust, pressed: "#8F3415" },
    quiet: { bg: "transparent", fg: color.teal, border: "transparent", pressed: color.tealSoft },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: pressed ? palette.pressed : palette.bg, borderColor: palette.border, opacity: disabled ? 0.45 : 1 },
        pressed && { transform: [{ translateY: 1 }] },
        style,
      ]}
    >
      {Icon ? <Icon size={19} color={palette.fg} strokeWidth={2.25} /> : null}
      <Text style={[s.buttonText, { color: palette.fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style, ...rest }: PressableProps & { children: ReactNode; style?: ViewStyle }) {
  return (
    <Pressable {...rest} style={({ pressed }) => [s.row, pressed && { backgroundColor: color.paper }, style]}>
      {children}
    </Pressable>
  );
}

/** Big minus / value / plus control. Built for gloves and a hurry. */
export function Stepper({
  value,
  onChange,
  unit,
  min = 0,
  step = 1,
  label,
  onPressValue,
}: {
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  min?: number;
  step?: number;
  label: string;
  onPressValue?: () => void;
}) {
  const change = (v: number) => {
    tap();
    onChange(Math.max(min, Math.round(v * 1000) / 1000));
  };
  return (
    <View style={s.stepper} accessible={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Kurangi ${label}`}
        disabled={value <= min}
        onPress={() => change(value - step)}
        style={({ pressed }) => [s.stepBtn, pressed && { backgroundColor: color.paperDeep }, value <= min && { opacity: 0.35 }]}
      >
        <Minus size={22} color={color.ink} strokeWidth={2.5} />
      </Pressable>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: `${formatNumber(value)} ${unit ?? ""}` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => change(e.nativeEvent.actionName === "increment" ? value + step : value - step)}
        onPress={onPressValue}
        style={s.stepValue}
      >
        <Text style={s.stepNumber}>{formatNumber(value)}</Text>
        {unit ? <Text style={s.stepUnit}>{unit}</Text> : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tambah ${label}`}
        onPress={() => change(value + step)}
        style={({ pressed }) => [s.stepBtn, s.stepPlus, pressed && { backgroundColor: color.pine }]}
      >
        <Plus size={22} color={color.white} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

/** Days of stock left as a pill meter, same scale as the web table. */
export function DaysPill({ days, leadTime }: { days: number | null; leadTime: number }) {
  if (days === null) return <Text style={[type.mono, { fontSize: 12 }]}>Tidak bergerak</Text>;
  const tone = days <= leadTime ? color.rust : days <= leadTime + 3 ? color.ochre : color.teal;
  const fill = Math.max(0.06, Math.min(1, days / 21));
  return (
    <View style={{ alignItems: "flex-end", gap: 4 }}>
      <Text style={[s.daysText, { color: tone }]}>{days >= 99 ? "99+" : formatNumber(Math.round(days * 10) / 10)} hari</Text>
      <View style={s.pillTrack}>
        <View style={[s.pillFill, { width: `${fill * 100}%`, backgroundColor: tone }]} />
      </View>
    </View>
  );
}

export function TenantMark({ name, accent, size = 34 }: { name: string; accent: string; size?: number }) {
  const initials = name
    .split(" ")
    .filter((w) => w.length > 2)
    .slice(-2)
    .map((w) => w[0])
    .join("");
  return (
    <View style={[s.mark, { width: size, height: size, backgroundColor: accent }]}>
      <Text style={[s.markText, { fontSize: size * 0.4 }]}>{initials}</Text>
    </View>
  );
}

export function SyncChip() {
  const { online, pending } = useStore();
  const state = !online ? "offline" : pending > 0 ? "sending" : "synced";
  const Icon = state === "offline" ? CloudOff : state === "sending" ? RefreshCw : Check;
  const text = state === "offline" ? `Luring · ${pending} antre` : state === "sending" ? `Mengirim ${pending}` : "Tersimpan";
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={state === "offline" ? `Luring, ${pending} catatan menunggu dikirim` : text}
      style={[s.chip, state === "offline" && { backgroundColor: color.brass, borderColor: color.brass }]}
    >
      <Icon size={13} color={state === "offline" ? color.ink : color.sheet} strokeWidth={2.5} />
      <Text style={[s.chipText, state === "offline" && { color: color.ink }]}>{text}</Text>
    </View>
  );
}

/** Pine band with the brass rule: the same header as the web app. */
export function PineHeader({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View>
      <View style={[s.pine, { paddingTop: insets.top + 10 }]}>{children}</View>
      <View style={{ height: 3, backgroundColor: color.brass }} />
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View style={s.empty}>
      <Text style={type.h3}>{title}</Text>
      <Text style={[type.bodySmall, { marginTop: 6, textAlign: "center" }]}>{body}</Text>
      {action ? <View style={{ marginTop: 16, alignSelf: "stretch" }}>{action}</View> : null}
    </View>
  );
}

export function ToastHost({ bottom }: { bottom: number }) {
  const { toast, undo, dismissToast } = useStore();
  if (!toast) return null;
  return (
    <View style={[s.toast, { bottom }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Text style={s.toastText} onPress={dismissToast}>
        {toast.message}
      </Text>
      {toast.undoEventId ? (
        <Pressable accessibilityRole="button" onPress={() => undo(toast.undoEventId!)} hitSlop={10} style={s.toastAction}>
          <Text style={s.toastActionText}>Batalkan</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const s = StyleSheet.create({
  card: {
    backgroundColor: color.sheet,
    borderWidth: hairline,
    borderColor: color.ink,
    borderRadius: radius.md,
    overflow: "hidden",
    shadowColor: color.ink,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  stamp: { alignSelf: "flex-start", borderWidth: 1, borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 2 },
  stampText: { fontFamily: font.monoMedium, fontSize: 11, letterSpacing: 0.6, textTransform: "uppercase" },
  button: {
    minHeight: 52,
    borderWidth: hairline,
    borderRadius: radius.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  buttonText: { fontFamily: font.bodyBold, fontSize: 16 },
  row: { minHeight: touch, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  stepper: { flexDirection: "row", alignItems: "stretch", height: 60, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.md, overflow: "hidden" },
  stepBtn: { width: 64, alignItems: "center", justifyContent: "center", backgroundColor: color.paper },
  stepPlus: { backgroundColor: color.teal },
  stepValue: { flex: 1, flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 6, paddingTop: 10, backgroundColor: color.sheet, borderLeftWidth: hairline, borderRightWidth: hairline, borderColor: color.ink },
  stepNumber: { fontFamily: font.display, fontSize: 30, color: color.ink, fontVariant: ["tabular-nums"] },
  stepUnit: { fontFamily: font.bodyMedium, fontSize: 15, color: color.muted },
  daysText: { fontFamily: font.monoMedium, fontSize: 12.5, fontVariant: ["tabular-nums"] },
  pillTrack: { width: 64, height: 6, borderRadius: 3, backgroundColor: color.paperDeep, overflow: "hidden" },
  pillFill: { height: 6, borderRadius: 3 },
  mark: { borderRadius: radius.sm, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#FFFFFF40" },
  markText: { fontFamily: font.display, color: color.white },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: "#FFFFFF40", borderRadius: radius.xs, paddingHorizontal: 7, height: 24 },
  chipText: { fontFamily: font.monoMedium, fontSize: 11, color: color.sheet, letterSpacing: 0.3 },
  pine: { backgroundColor: color.pine, paddingHorizontal: 16, paddingBottom: 14 },
  empty: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24 },
  toast: {
    position: "absolute",
    left: 12,
    right: 12,
    backgroundColor: color.ink,
    borderRadius: radius.md,
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  toastText: { flex: 1, fontFamily: font.bodyMedium, fontSize: 15, color: color.sheet, paddingVertical: 12 },
  toastAction: { paddingHorizontal: 12, height: 40, justifyContent: "center", borderRadius: radius.sm, backgroundColor: "#FFFFFF1A" },
  toastActionText: { fontFamily: font.bodyBold, fontSize: 15, color: color.brass },
  sheetHead: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, borderBottomWidth: hairline, borderBottomColor: color.line },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: hairline, borderColor: color.ink, borderRadius: radius.sm, backgroundColor: color.sheet },
});

/** Top of a modal screen: colored rule, eyebrow, title, close. */
export function SheetHeader({ eyebrow, title, accent = color.teal, tone, onClose }: { eyebrow: string; title: string; accent?: string; tone?: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: color.paper, paddingTop: Platform.OS === "ios" ? 8 : insets.top }}>
      <View style={{ height: 4, backgroundColor: accent }} />
      <View style={s.sheetHead}>
        <View style={{ flex: 1, gap: 4 }}>
          <Eyebrow tone={tone ?? accent}>{eyebrow}</Eyebrow>
          <Text style={type.h2} accessibilityRole="header">
            {title}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={onClose} hitSlop={8} style={s.close}>
          <X size={22} color={color.ink} strokeWidth={2.25} />
        </Pressable>
      </View>
    </View>
  );
}
