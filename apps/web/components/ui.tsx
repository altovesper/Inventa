import Image from "next/image";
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

export function Kbd({ children, className, onDark }: { children: ReactNode; className?: string; onDark?: boolean }) {
  return (
    <kbd
      className={cx(
        "inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-xs border px-1 font-mono text-[10.5px] leading-none",
        onDark ? "border-cream/45 bg-white/5 text-cream" : "border-ink/40 bg-sheet text-muted",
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
    <div className="relative rounded-sm bg-sheet px-8 py-10 text-center shadow-[0_0_0_1px_#e3dccb]">
      {/* An empty shelf slot: the same dashed outline the shelf scene uses for stock that ran out. */}
      <svg aria-hidden width="88" height="54" viewBox="0 0 88 54" className="mx-auto mb-4">
        <rect x="10" y="4" width="68" height="40" fill="none" stroke="#9a8f7a" strokeWidth="1.5" strokeDasharray="5 4" />
        <rect x="0" y="44" width="88" height="8" fill="#71857c" />
        <rect x="0" y="44" width="88" height="2.5" fill="#98aaa2" />
      </svg>
      {stamp ? <span className="stamp mb-2 text-teal">{stamp}</span> : null}
      <p className="font-display text-[22px] font-bold leading-7">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-[14.5px] leading-6 text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, error, onRetry }: { title: string; error: Error; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-sm bg-rust-soft px-5 py-4 shadow-[inset_4px_0_0_#b2421c]">
      <p className="font-display text-[18px] font-bold text-rust">{title}</p>
      <p className="mt-1 text-muted">{error.message}</p>
      <p className="mt-1 text-[13.5px] text-muted">Data contoh tersimpan di browser ini. Coba muat lagi; kalau masih gagal, hapus data situs lalu buka ulang.</p>
      {onRetry ? (
        <Button className="mt-3" size="sm" onClick={onRetry}>
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}

/**
 * The product mark: an I that is also a two-tier shelf seen end-on, with
 * one rust crate on the lower shelf, the thing to deal with today. Same
 * geometry as docs/brand/inventa-mark.svg. "dark" is for the pine header.
 */
export function InventaMark({ size = 40, tone = "dark", className }: { size?: number; tone?: "dark" | "light"; className?: string }) {
  const ink = tone === "dark" ? "#f5f4f0" : "#0f3d37";
  const crate = tone === "dark" ? "#e8774a" : "#b2421c";
  return (
    <svg aria-hidden width={size} height={size} viewBox="-3 -3 30 30" className={className}>
      <path
        fill={ink}
        d="M1 0H23A1 1 0 0 1 24 1V4A1 1 0 0 1 23 5H15V19H23A1 1 0 0 1 24 20V23A1 1 0 0 1 23 24H1A1 1 0 0 1 0 23V20A1 1 0 0 1 1 19H9V5H1A1 1 0 0 1 0 4V1A1 1 0 0 1 1 0Z"
      />
      <path fill={crate} d="M17.5 10H23A1 1 0 0 1 24 11V16.5A1 1 0 0 1 23 17.5H17.5A1 1 0 0 1 16.5 16.5V11A1 1 0 0 1 17.5 10Z" />
    </svg>
  );
}

/**
 * SCRIPTA Team logo. The lime mark needs a dark ground, so in boxed blocks it
 * sits on an ink tile; in the quiet footers it is drawn in ink, like the icons
 * beside it, instead of a dark square on cream.
 */
export function ScriptaLogo({ size, tone = "tile" }: { size: number; tone?: "tile" | "ink" | "bare" }) {
  // On the dark stockroom wall the lime mark reads by itself, no tile needed.
  if (tone === "bare") {
    return <Image src="/scripta-logo.png" alt="SCRIPTA Team" width={size} height={size} className="shrink-0" />;
  }
  if (tone === "ink") {
    return <Image src="/scripta-logo-ink.png" alt="SCRIPTA Team" width={size} height={size} className="shrink-0" />;
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-sm bg-ink"
      style={{ width: size, height: size }}
      role="img"
      aria-label="SCRIPTA Team"
    >
      <Image src="/scripta-logo.png" alt="" width={Math.round(size * 0.72)} height={Math.round(size * 0.72)} />
    </span>
  );
}
