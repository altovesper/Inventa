import { Slot } from "@rn-primitives/slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { Platform, Text as RNText, type Role } from "react-native";
import { cn } from "@/lib/utils";

// From React Native Reusables (text.tsx). Variants are Inventa's type scale:
// IBM Plex Sans for titles and figures, Hanken Grotesk for reading, Plex Mono
// only for codes (SKU, batch, PO number). Custom fonts carry their weight in
// the family name, so no font-weight utilities here.
const textVariants = cva(cn("font-body text-foreground text-base leading-6", Platform.select({ web: "select-text" })), {
  variants: {
    variant: {
      default: "",
      largeTitle: "font-display text-[30px] leading-[36px] tracking-tight",
      title: "font-display text-[22px] leading-7 tracking-tight",
      heading: "font-display text-lg leading-6",
      strong: "font-body-semibold text-base leading-6",
      muted: "text-muted-foreground text-[15px] leading-[22px]",
      small: "text-muted-foreground text-[13px] leading-[18px]",
      section: "font-body-semibold text-muted-foreground text-[13px] leading-[18px]",
      code: "font-mono text-muted-foreground text-[13px] leading-[18px]",
      figure: "font-display text-foreground text-base leading-6",
    },
  },
  defaultVariants: { variant: "default" },
});

type TextVariantProps = VariantProps<typeof textVariants>;
type TextVariant = NonNullable<TextVariantProps["variant"]>;

const ROLE: Partial<Record<TextVariant, Role>> = { largeTitle: "heading", title: "heading", heading: "heading" };

const TextClassContext = React.createContext<string | undefined>(undefined);

function Text({
  className,
  asChild = false,
  variant = "default",
  style,
  ...props
}: React.ComponentProps<typeof RNText> & TextVariantProps & { asChild?: boolean }) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  return (
    <Component
      className={cn(textVariants({ variant }), textClass, className)}
      role={variant ? ROLE[variant] : undefined}
      {...props}
      style={[{ fontVariant: ["tabular-nums"] }, style]}
    />
  );
}

export { Text, TextClassContext, textVariants };
