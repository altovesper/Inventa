import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentType } from "react";
import { Platform, Pressable } from "react-native";
import { tap } from "@/components/haptics";
import { Text, TextClassContext } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { color } from "@/theme";

// From React Native Reusables (button.tsx). Changes for Inventa: taller
// targets (48 and 56 pt) because staff use it standing up, one radius, no
// shadow, haptic on press, and an optional leading icon.
const buttonVariants = cva(
  cn(
    "group shrink-0 flex-row items-center justify-center gap-2 rounded-[10px]",
    Platform.select({ web: "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 transition-colors" }),
  ),
  {
    variants: {
      variant: {
        default: cn("bg-primary active:bg-[#0B564E]", Platform.select({ web: "hover:bg-[#0B564E]" })),
        destructive: cn("bg-destructive active:bg-[#8F3415]", Platform.select({ web: "hover:bg-[#8F3415]" })),
        outline: cn("border-input bg-card active:bg-secondary border", Platform.select({ web: "hover:bg-secondary" })),
        secondary: cn("bg-secondary active:bg-input", Platform.select({ web: "hover:bg-input" })),
        ghost: cn("active:bg-accent", Platform.select({ web: "hover:bg-accent" })),
      },
      size: {
        default: "h-12 px-4",
        lg: "h-14 px-5",
        sm: "h-10 px-3",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

const buttonTextVariants = cva("font-body-semibold text-[16px] leading-5", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      destructive: "text-white",
      outline: "text-foreground",
      secondary: "text-secondary-foreground",
      ghost: "text-primary",
    },
    size: { default: "", lg: "text-[17px]", sm: "text-[15px]", icon: "" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const ICON_COLOR = {
  default: color.white,
  destructive: color.white,
  outline: color.ink,
  secondary: color.ink,
  ghost: color.primary,
} as const;

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

type ButtonProps = Omit<React.ComponentProps<typeof Pressable>, "children"> &
  VariantProps<typeof buttonVariants> & { label?: string; icon?: IconType; children?: React.ReactNode };

function Button({ className, variant, size, label, icon: Icon, children, onPress, ...props }: ButtonProps) {
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <Pressable
        className={cn(props.disabled && "opacity-45", buttonVariants({ variant, size }), className)}
        role="button"
        accessibilityRole="button"
        accessibilityState={{ disabled: !!props.disabled }}
        onPress={(e) => {
          tap();
          onPress?.(e);
        }}
        {...props}
      >
        {Icon ? <Icon size={size === "sm" ? 17 : 19} color={ICON_COLOR[variant ?? "default"]} strokeWidth={2.1} /> : null}
        {label ? <Text numberOfLines={1}>{label}</Text> : children}
      </Pressable>
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
