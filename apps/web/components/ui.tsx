import type { ComponentProps, ReactNode } from "react";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xs font-medium transition-colors duration-150 disabled:opacity-50",
        size === "md" ? "h-9 px-3.5 text-[13px]" : "h-7 px-2.5 text-[12px]",
        variant === "primary" && "bg-teal text-white hover:bg-teal-hover",
        variant === "secondary" && "border border-line-strong bg-surface text-ink hover:border-ink-3 hover:bg-white",
        variant === "ghost" && "text-ink-2 hover:bg-paper-sunken hover:text-ink",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cx(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-xs border border-line-strong bg-surface px-1 font-mono text-[10px] leading-none text-ink-3",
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

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="border border-dashed border-line-strong px-8 py-12 text-center">
      <p className="font-display text-[15px] font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-ink-2">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, error, onRetry }: { title: string; error: Error; onRetry?: () => void }) {
  return (
    <div role="alert" className="border border-rust/40 bg-rust-weak px-5 py-4">
      <p className="font-display font-semibold text-rust">{title}</p>
      <p className="mt-1 text-ink-2">{error.message}</p>
      {onRetry ? (
        <Button className="mt-3" size="sm" onClick={onRetry}>
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}
