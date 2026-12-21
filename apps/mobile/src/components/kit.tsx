import { type BusinessType, BUSINESS_LOGOS } from "@inventa/db/logos";
import { addDays, formatDate, formatNumber } from "@inventa/domain";
import { Check, ChevronRight, CloudOff, Minus, Plus, X } from "lucide-react-native";
import type { ComponentType, ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { G, Path, Rect } from "react-native-svg";
import { tap } from "@/components/haptics";
import { Text } from "@/components/ui/text";
import { useStore } from "@/data/store";
import { cn } from "@/lib/utils";
import { KIND, type TaskTone, color } from "@/theme";

// App-level pieces built on the Reusables primitives. Layout follows the iOS
// grouped-list pattern: a large title on the page background, then white
// groups with hairline rows. Hierarchy comes from size and weight, not from
// colored bands.

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** Large-title page header for the tab screens. */
export function ScreenHeader({ title, top, right, children }: { title: string; top?: ReactNode; right?: ReactNode; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="bg-background px-4 pb-3" style={{ paddingTop: insets.top + (top ? 8 : 14) }}>
      {top ? <View className="mb-3 min-h-11 flex-row items-center justify-between gap-3">{top}</View> : null}
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="largeTitle" accessibilityRole="header" className="shrink">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

/** Top of a modal: small kicker, title, round close button. */
export function SheetHeader({ kicker, title, tone, onClose }: { kicker: string; title: string; tone?: TaskTone; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="bg-background border-border border-b px-4 pb-3.5" style={{ paddingTop: Math.max(insets.top + 8, 14) }}>
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1">
          {tone ? (
            <View className="flex-row items-center gap-2">
              <Stamp tone={tone} />
              <Text variant="code" className="text-muted-foreground text-[12px]">
                {kicker}
              </Text>
            </View>
          ) : (
            <Text variant="small" className="font-body-medium">
              {kicker}
            </Text>
          )}
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup"
          hitSlop={10}
          onPress={() => {
            tap();
            onClose();
          }}
          className="bg-secondary active:bg-border h-10 w-10 items-center justify-center rounded-md"
        >
          <X size={19} color={color.muted} strokeWidth={2.4} />
        </Pressable>
      </View>
    </View>
  );
}

/** A titled block: section label on the left, optional note on the right. */
export function Section({ title, aside, children, className }: { title: string; aside?: string; children: ReactNode; className?: string }) {
  return (
    <View className={cn("gap-2", className)}>
      <View className="flex-row items-baseline justify-between px-1">
        <Text variant="section" accessibilityRole="header">
          {title}
        </Text>
        {aside ? <Text variant="small">{aside}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** White group with hairline dividers between its rows. */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn("bg-card border-border overflow-hidden rounded-lg border", className)}>{children}</View>;
}

/** One row of a Group. Dividers are inset past the leading icon, like iOS. */
export function Row({
  children,
  onPress,
  first,
  inset = 16,
  chevron = !!onPress,
  className,
  accessibilityLabel,
  accessibilityRole,
  accessibilityState,
}: {
  children: ReactNode;
  onPress?: () => void;
  first?: boolean;
  inset?: number;
  chevron?: boolean;
  className?: string;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "radio" | "checkbox";
  accessibilityState?: { selected?: boolean; checked?: boolean; disabled?: boolean };
}) {
  const body = (
    <>
      {!first ? <View className="bg-hairline absolute right-0 top-0 h-px" style={{ left: inset }} /> : null}
      <View className="flex-1 flex-row items-center gap-3">{children}</View>
      {chevron ? <ChevronRight size={18} color={color.faint} strokeWidth={2.2} /> : null}
    </>
  );
  const base = cn("min-h-14 flex-row items-center gap-2 px-4 py-3", className);
  if (!onPress) return <View className={base}>{body}</View>;
  return (
    <Pressable
      accessibilityRole={accessibilityRole ?? "button"}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      onPress={() => {
        tap();
        onPress();
      }}
      className={cn(base, "active:bg-secondary web:hover:bg-[#F7F4EC]")}
    >
      {body}
    </Pressable>
  );
}

/** Square icon on a tinted ground: marks the kind of a row at a glance. */
export function IconTile({ icon: Icon, fg = color.primary, bg = color.accent, size = 36 }: { icon: IconType; fg?: string; bg?: string; size?: number }) {
  return (
    <View className="items-center justify-center rounded-md" style={{ width: size, height: size, backgroundColor: bg }}>
      <Icon size={size * 0.5} color={fg} strokeWidth={2.1} />
    </View>
  );
}

/** Sample logo of a demo business; same artwork as the web app. */
export function TenantMark({ type, accent, size = 32 }: { type: BusinessType; accent: string; size?: number }) {
  const logo = BUSINESS_LOGOS[type];
  const radius = logo.shape === "circle" ? size / 2 : logo.shape === "rounded" ? size * 0.28 : size * 0.12;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Rect width={size} height={size} rx={radius} fill={accent} />
      <G transform={`translate(${size * 0.2} ${size * 0.2}) scale(${(size * 0.6) / 256})`}>
        <Path d={logo.path} fill="#FFFDF8" />
      </G>
    </Svg>
  );
}

/**
 * Sync state as a strip above the tab bar. Quiet while everything is sent;
 * it only appears when records are waiting (offline) or on their way, and
 * says what will happen next.
 */
export function useSyncState() {
  const { online, pending } = useStore();
  return !online ? ("offline" as const) : pending > 0 ? ("sending" as const) : null;
}

export const SYNC_BAR_HEIGHT = 40;

export function SyncBar() {
  const { pending } = useStore();
  const state = useSyncState();
  if (!state) return null;
  const offline = state === "offline";
  const text = offline
    ? pending > 0
      ? `Luring. ${pending} catatan tersimpan di ponsel, dikirim saat ada sinyal.`
      : "Luring. Catatan baru tetap tersimpan di ponsel."
    : `Mengirim ${pending} catatan…`;
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="text"
      className={cn("flex-row items-center gap-2.5 border-t px-4", offline ? "bg-expiry-soft border-expiry/30" : "bg-card border-border")}
      style={{ height: SYNC_BAR_HEIGHT }}
    >
      {offline ? <CloudOff size={16} color={color.expiry} strokeWidth={2.3} /> : <ActivityIndicator size="small" color={color.muted} />}
      <Text numberOfLines={1} className={cn("font-body-medium flex-1 text-[13px] leading-4", offline ? "text-expiry" : "text-muted-foreground")}>
        {text}
      </Text>
    </View>
  );
}

/**
 * Task-kind stamp: the same mono caps label, thin rule and faint fill as the
 * web app's `stamp` utility, so a "PESAN ULANG" looks identical on both.
 */
export function Stamp({ tone, label }: { tone: TaskTone; label?: string }) {
  const fg = KIND[tone].fg;
  return (
    <View className="self-start rounded-[3px] border px-1.5" style={{ borderColor: `${fg}73`, backgroundColor: `${fg}14` }}>
      <Text className="font-mono-medium text-[10.5px] uppercase leading-[18px] tracking-[0.6px]" style={{ color: fg }}>
        {label ?? KIND[tone].label}
      </Text>
    </View>
  );
}

/** Rank square for ordered work lists; matches the web list's 01, 02, 03. */
export function RankBox({ n, active }: { n: number; active?: boolean }) {
  return (
    <View className={cn("h-8 w-8 items-center justify-center rounded-[4px] border", active ? "bg-ink border-ink" : "bg-sheet border-ink/80")}>
      <Text className={cn("font-mono-medium text-[12px] leading-4", active ? "text-sheet" : "text-foreground")}>{String(n).padStart(2, "0")}</Text>
    </View>
  );
}

/** Big minus / value / plus control. Built for a hurry and wet hands. */
export function Stepper({
  value,
  onChange,
  unit,
  min = 0,
  step = 1,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  min?: number;
  step?: number;
  label: string;
}) {
  const change = (v: number) => {
    tap();
    onChange(Math.max(min, Math.round(v * 1000) / 1000));
  };
  const atMin = value <= min;
  return (
    <View className="bg-card border-input h-16 flex-row items-center gap-2 rounded-lg border p-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Kurangi ${label}`}
        disabled={atMin}
        onPress={() => change(value - step)}
        className={cn("bg-secondary active:bg-border h-full w-14 items-center justify-center rounded-md", atMin && "opacity-40")}
      >
        <Minus size={22} color={color.ink} strokeWidth={2.4} />
      </Pressable>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: `${formatNumber(value)} ${unit ?? ""}` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => change(e.nativeEvent.actionName === "increment" ? value + step : value - step)}
        className="flex-1 flex-row items-baseline justify-center gap-1.5"
      >
        <Text className="font-display text-[28px] leading-9">{formatNumber(value)}</Text>
        {unit ? <Text variant="muted">{unit}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tambah ${label}`}
        onPress={() => change(value + step)}
        className="bg-primary active:bg-[#0B564E] h-full w-14 items-center justify-center rounded-md"
      >
        <Plus size={22} color={color.white} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} className="bg-secondary h-11 flex-row rounded-md p-[3px]">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onChange(o.key);
            }}
            className={cn("flex-1 items-center justify-center rounded-[4px]", on && "bg-card border-border border")}
          >
            <Text className={cn("text-[15px] leading-5", on ? "font-body-semibold" : "font-body-medium text-muted-foreground")} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Days of stock left: figure plus a short meter, same scale as the web table. */
export function DaysMeter({ days, leadTime }: { days: number | null; leadTime: number }) {
  if (days === null) return <Text variant="small">Tidak bergerak</Text>;
  const tone = days <= leadTime ? color.reorder : days <= leadTime + 3 ? color.expiry : color.primary;
  const fill = Math.max(0.06, Math.min(1, days / 21));
  return (
    <View className="items-end gap-1">
      <Text className="font-body-medium text-[13px] leading-4" style={{ color: tone }}>
        {days >= 99 ? "99+" : formatNumber(Math.round(days * 10) / 10)} hari
      </Text>
      <View className="bg-secondary h-1 w-14 overflow-hidden rounded-[1px]">
        <View className="h-1" style={{ width: `${fill * 100}%`, backgroundColor: tone }} />
      </View>
    </View>
  );
}

/** Callout box. Tone decides the ground; text explains what to do next. */
export function Notice({ tone = "neutral", title, children, className }: { tone?: "neutral" | TaskTone | "ok"; title?: string; children?: ReactNode; className?: string }) {
  const ground = {
    neutral: "bg-card border-border",
    ok: "bg-ok-soft border-primary/20",
    reorder: "bg-reorder-soft border-reorder/25",
    expiry: "bg-expiry-soft border-expiry/25",
    recount: "bg-recount-soft border-recount/25",
  }[tone];
  const ink = { neutral: "", ok: "text-accent-foreground", reorder: "text-reorder", expiry: "text-expiry", recount: "text-recount" }[tone];
  return (
    <View className={cn("gap-1 rounded-lg border px-4 py-3.5", ground, className)} accessibilityRole={tone === "reorder" ? "alert" : undefined}>
      {title ? <Text className={cn("font-body-semibold", ink)}>{title}</Text> : null}
      {typeof children === "string" ? <Text className="text-[15px] leading-[22px]">{children}</Text> : children}
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View className="items-center px-6 py-10">
      <Text variant="heading" className="text-center">
        {title}
      </Text>
      <Text variant="muted" className="mt-1.5 text-center">
        {body}
      </Text>
      {action ? <View className="mt-5 self-stretch">{action}</View> : null}
    </View>
  );
}

/** Sticky bottom area for the one primary action of a modal. */
export function ActionBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="bg-card border-border gap-2.5 border-t px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
      {children}
    </View>
  );
}

export function ToastHost({ bottom }: { bottom: number }) {
  const { toast, undo, dismissToast } = useStore();
  if (!toast) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      className="bg-ink absolute left-3 right-3 min-h-[52px] flex-row items-center gap-2.5 rounded-lg pl-4 pr-1.5"
      style={{ bottom }}
    >
      <Check size={17} color="#E3B23C" strokeWidth={2.75} />
      <Text className="font-body-medium text-sheet flex-1 py-3 text-[15px] leading-5" onPress={dismissToast}>
        {toast.message}
      </Text>
      {toast.undoEventId ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => undo(toast.undoEventId!)}
          className="h-10 justify-center rounded-md px-3 active:bg-white/10"
        >
          <Text className="font-body-semibold text-[15px] text-[#8FD3C8]">Batalkan</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Expiry date for a new batch, nudged a day at a time. */
export function ExpiryField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View className="bg-expiry-soft border-expiry/25 flex-row items-center gap-2 rounded-lg border py-2 pl-4 pr-2">
      <View className="flex-1">
        <Text variant="small" className="text-expiry">
          Kedaluwarsa batch baru
        </Text>
        <Text variant="strong">{formatDate(value, { weekday: true })}</Text>
      </View>
      {[-1, 1].map((d) => (
        <Pressable
          key={d}
          accessibilityRole="button"
          accessibilityLabel={d < 0 ? "Mundurkan tanggal kedaluwarsa satu hari" : "Majukan tanggal kedaluwarsa satu hari"}
          onPress={() => {
            tap();
            onChange(addDays(value, d));
          }}
          className="bg-card active:bg-secondary h-11 w-12 items-center justify-center rounded-md"
        >
          <Text className="font-body-semibold text-[15px]">{d < 0 ? "−1" : "+1"}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Inventa mark: the I-shelf with one rust crate. Same paths as docs/brand. */
export function InventaMark({ size = 40, tone = "light" }: { size?: number; tone?: "light" | "dark" }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Inventa">
      <Path
        fill={tone === "light" ? color.pine : "#F5F4F0"}
        d="M1 0H23A1 1 0 0 1 24 1V4A1 1 0 0 1 23 5H15V19H23A1 1 0 0 1 24 20V23A1 1 0 0 1 23 24H1A1 1 0 0 1 0 23V20A1 1 0 0 1 1 19H9V5H1A1 1 0 0 1 0 4V1A1 1 0 0 1 1 0Z"
      />
      <Path fill={tone === "light" ? color.reorder : "#E8774A"} d="M17.5 10H23A1 1 0 0 1 24 11V16.5A1 1 0 0 1 23 17.5H17.5A1 1 0 0 1 16.5 16.5V11A1 1 0 0 1 17.5 10Z" />
    </Svg>
  );
}
