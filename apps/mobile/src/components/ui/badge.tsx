import { cva, type VariantProps } from "class-variance-authority";
import { View } from "react-native";
import { Text, TextClassContext } from "@/components/ui/text";
import { cn } from "@/lib/utils";

// From React Native Reusables (badge.tsx). Inventa adds one variant per task
// kind, the same three colors the web app uses, and squares the corners a
// to 3 px so a badge reads as a printed label, never as a pill.
const badgeVariants = cva("shrink-0 flex-row items-center self-start gap-1 rounded-[3px] px-1.5 py-[3px]", {
  variants: {
    variant: {
      default: "bg-primary",
      secondary: "bg-secondary",
      outline: "border-border border",
      reorder: "bg-reorder-soft",
      expiry: "bg-expiry-soft",
      recount: "bg-recount-soft",
      ok: "bg-ok-soft",
    },
  },
  defaultVariants: { variant: "default" },
});

const badgeTextVariants = cva("font-body-semibold text-[12px] leading-4", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      secondary: "text-secondary-foreground",
      outline: "text-foreground",
      reorder: "text-reorder",
      expiry: "text-expiry",
      recount: "text-recount",
      ok: "text-ok",
    },
  },
  defaultVariants: { variant: "default" },
});

type BadgeProps = React.ComponentProps<typeof View> & VariantProps<typeof badgeVariants> & { label?: string };

function Badge({ className, variant, label, children, ...props }: BadgeProps) {
  return (
    <TextClassContext.Provider value={badgeTextVariants({ variant })}>
      <View className={cn(badgeVariants({ variant }), className)} {...props}>
        {label ? <Text>{label}</Text> : children}
      </View>
    </TextClassContext.Provider>
  );
}

export { Badge, badgeTextVariants, badgeVariants };
export type { BadgeProps };
