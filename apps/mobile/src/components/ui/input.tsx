import { Platform, TextInput } from "react-native";
import { cn } from "@/lib/utils";
import { color } from "@/theme";

// From React Native Reusables (input.tsx), at 48 pt and 16 px text so iOS
// does not zoom into the field on focus.
function Input({ className, ...props }: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      placeholderTextColor={color.faint}
      className={cn(
        "font-body border-input bg-card text-foreground h-12 w-full rounded-[10px] border px-3.5 text-base",
        props.editable === false && "opacity-50",
        Platform.select({ web: "outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30" }),
        className,
      )}
      {...props}
    />
  );
}

export { Input };
