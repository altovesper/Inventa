import type { ComponentProps, ReactNode } from "react";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "border-teal bg-teal text-white hover:border-pine hover:bg-pine",
  secondary: "border-ink/70 bg-sheet text-ink hover:border-ink hover:bg-paper",
  ghost: "border-transparent text-teal hover:bg-teal-soft active:!translate-0",
  danger: "bg-sheet text-rust border-rust hover:bg-rust-soft",
};
const SIZE: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12.5px]",
  md: "h-10 px-4 text-[13.5px]",
  lg: "h-12 px-5 text-[15px]",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string) {
  return cx("btn", VARIANT[variant], SIZE[size], className);
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button type="button" className={buttonClass(variant, size, className)} {...props}>
      {children}
    </button>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cx(
        "inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-xs border border-ink/40 bg-sheet px-1 font-mono text-[10.5px] leading-none text-muted",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("eyebrow", className)}>{children}</p>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx("skeleton", className)} />;
}

/** Dashed note with a stamp: used when a list is empty on purpose, not by accident. */
export function EmptyState({
  title,
  body,
  action,
  stamp,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  stamp?: string;
}) {
  return (
    <div className="relative rounded-md border-[1.5px] border-dashed border-ink/35 bg-sheet px-8 py-10 text-center">
      {stamp ? (
        <span className="stamp mb-3 text-teal">{stamp}</span>
      ) : null}
      <p className="font-display text-[22px] font-bold leading-7">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-[14.5px] leading-6 text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, error, onRetry }: { title: string; error: Error; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-md border-[1.5px] border-rust bg-rust-soft px-5 py-4">
      <p className="font-display text-[18px] font-bold text-rust">{title}</p>
      <p className="mt-1 text-muted">{error.message}</p>
      {onRetry ? (
        <Button className="mt-3" size="sm" onClick={onRetry}>
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}

/** The product mark: a stock card, three ruled entries, the last one shorter. */
export function InventaMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 40 40" className={className}>
      <rect x="4" y="3" width="32" height="34" rx="4" fill="#fffdf8" />
      <path d="M4 12h32" stroke="#0f3d37" strokeWidth="2.5" />
      <path d="M10 19h20M10 24.5h20M10 30h12" stroke="#0e6b61" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="30" cy="7.5" r="2" fill="#e3b23c" />
    </svg>
  );
}
