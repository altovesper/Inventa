"use client";

import { DEMO_TODAY } from "@inventa/db";
import { formatDate } from "@inventa/domain";
import {
  Boxes,
  Check,
  ChevronsUpDown,
  type LucideIcon,
  ListTodo,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type TenantSummary, resetDemoData, useData } from "@/lib/data";
import { Kbd, cx } from "./ui";

const BUSINESS_LABEL = { grocery: "Toko kelontong", cafe: "Kafe", pharmacy: "Apotek" } as const;
const ROLE_LABEL = { owner: "Pemilik", manager: "Manajer", warehouse_staff: "Staf gudang", viewer: "Pengamat" } as const;

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  shortcut?: string;
}

export function Shell({ tenant, taskCount, children }: { tenant: TenantSummary; taskCount?: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/app/${tenant.slug}`;

  const nav: NavItem[] = [
    { href: `${base}/hari-ini`, label: "Hari ini", icon: ListTodo, shortcut: "G H" },
    { href: `${base}/produk`, label: "Produk", icon: Boxes, shortcut: "G P" },
  ];

  // Two-key navigation, as in Linear: G then H goes to Hari ini.
  useEffect(() => {
    let armed = false;
    let timer: number | undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && (e.target.closest("input, textarea, [contenteditable]") || e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (armed) {
        armed = false;
        if (key === "h") router.push(`${base}/hari-ini`);
        if (key === "p") router.push(`${base}/produk`);
        return;
      }
      if (key === "g") {
        armed = true;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => (armed = false), 900);
      }
      if (key === "/") {
        e.preventDefault();
        router.push(`${base}/produk?cari=1`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [base, router]);

  return (
    <div className="grid min-h-dvh grid-cols-[232px_1fr]">
      <aside className="sticky top-0 flex h-dvh flex-col border-r border-line bg-paper">
        <div className="flex h-14 items-center gap-2 border-b border-line px-4">
          <Wordmark />
          <span className="ml-auto rounded-xs border border-line px-1.5 py-px font-mono text-[10px] uppercase tracking-wider text-ink-3">
            Demo
          </span>
        </div>

        <TenantSwitcher current={tenant} />

        <nav aria-label="Menu utama" className="flex-1 px-2 py-3">
          <ul className="space-y-px">
            {nav.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              const content = (
                <>
                  <Icon aria-hidden size={16} strokeWidth={1.75} className={active ? "text-teal" : "text-ink-3"} />
                  <span>{item.label}</span>
                  {item.href.endsWith("hari-ini") && taskCount ? (
                    <span className="ml-auto font-mono text-[11px] tabular text-rust">{taskCount}</span>
                  ) : null}
                </>
              );
              return (
                <li key={item.href}>
                  <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "flex h-8 items-center gap-2.5 rounded-xs px-2.5 text-[13px] transition-colors duration-150",
                        active ? "bg-surface font-medium text-ink shadow-[inset_2px_0_0_var(--color-teal)]" : "text-ink-2 hover:bg-paper-sunken hover:text-ink",
                      )}
                    >
                      {content}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-line px-2 py-3">
          <UserSwitcher />
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-line bg-paper/95 px-8 backdrop-blur-[2px]">
          <p className="font-mono text-[12px] text-ink-2">{formatDate(DEMO_TODAY, { weekday: true })}</p>
          <span className="h-4 w-px bg-line" />
          <p className="text-[12px] text-ink-3">Tanggal demo dikunci agar data contoh selalu sama.</p>
          <button
            type="button"
            onClick={() => router.push(`${base}/produk?cari=1`)}
            className="ml-auto flex h-8 w-72 items-center gap-2 rounded-xs border border-line bg-surface px-2.5 text-left text-[13px] text-ink-3 hover:border-line-strong"
          >
            Cari produk atau SKU
            <Kbd className="ml-auto">/</Kbd>
          </button>
        </header>
        <main className="px-8 py-7">{children}</main>
      </div>
    </div>
  );
}

function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      {/* A stock card: three ruled lines, the last one shorter. */}
      <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" className="text-teal">
        <rect x="1.5" y="1.5" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M4.5 6h9M4.5 9h9M4.5 12h5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className="font-display text-[16px] font-semibold tracking-[-0.01em]">Inventa</span>
    </span>
  );
}

function TenantSwitcher({ current }: { current: TenantSummary }) {
  const { tenants } = useData();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative border-b border-line p-2">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 rounded-xs px-2 py-1.5 text-left hover:bg-paper-sunken"
      >
        <TenantMark tenant={current} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{current.name}</span>
          <span className="block text-[11px] text-ink-3">
            {BUSINESS_LABEL[current.businessType]} · {ROLE_LABEL[current.role]}
          </span>
        </span>
        <ChevronsUpDown aria-hidden size={14} className="text-ink-3" />
      </button>
      {open ? (
        <div role="listbox" aria-label="Pilih usaha" className="absolute inset-x-2 top-full z-20 mt-1 border border-line-strong bg-surface py-1">
          <p className="eyebrow px-3 pb-1 pt-1.5">Usaha kamu</p>
          {tenants.map((t) => (
            <Link
              key={t.id}
              role="option"
              aria-selected={t.id === current.id}
              href={`/app/${t.slug}/hari-ini`}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-paper"
            >
              <TenantMark tenant={t} />
              <span className="flex-1 truncate">{t.name}</span>
              {t.id === current.id ? <Check aria-hidden size={14} className="text-teal" /> : null}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Square in the business's own colour, so you always know which shop you are in. */
export function TenantMark({ tenant, size = 22 }: { tenant: Pick<TenantSummary, "name" | "accentColor">; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-xs font-display text-[11px] font-semibold text-white"
      style={{ background: tenant.accentColor, width: size, height: size }}
    >
      {tenant.name
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0])
        .join("")}
    </span>
  );
}

function UserSwitcher() {
  const { user, users, setUser } = useData();
  const router = useRouter();
  return (
    <div className="px-2.5 pt-1">
      <label htmlFor="demo-user" className="eyebrow flex items-center gap-1.5">
        <Users aria-hidden size={12} /> Masuk sebagai
      </label>
      <select
        id="demo-user"
        value={user.id}
        onChange={(e) => {
          setUser(e.target.value);
          router.push("/app");
        }}
        className="mt-1 h-8 w-full rounded-xs border border-line bg-surface px-2 text-[13px]"
      >
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => void resetDemoData()} className="mt-2 text-[12px] text-ink-3 underline-offset-2 hover:text-ink hover:underline">
        Kembalikan data demo
      </button>
    </div>
  );
}
