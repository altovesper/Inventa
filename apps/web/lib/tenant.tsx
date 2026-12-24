"use client";

import { DEMO_TODAY, type TodayView, loadToday } from "@inventa/db";
import Link from "next/link";
import { createContext, use } from "react";
import { Shell } from "@/components/shell";
import { EmptyState, ErrorState, InventaMark } from "@/components/ui";
import { type QueryState, type TenantSummary, useData, useTenantQuery } from "./data";

interface TenantState {
  tenant: TenantSummary;
  today: QueryState<TodayView> & { reload: () => void };
}

const TenantContext = createContext<TenantState | null>(null);

export function useTenant(): TenantState {
  const ctx = use(TenantContext);
  if (!ctx) throw new Error("useTenant must be used inside TenantLayout");
  return ctx;
}

/** Resolves the business from the URL and computes today's view once for all pages under it. */
export function TenantLayout({ slug, children }: { slug: string; children: React.ReactNode }) {
  const { tenants, user } = useData();
  const tenant = tenants.find((t) => t.slug === slug);
  const today = useTenantQuery(tenant?.id, (tx) => loadToday(tx, DEMO_TODAY));

  if (!tenant) {
    return (
      <div className="min-h-dvh">
        <div className="wall">
          <div className="mx-auto flex h-[64px] max-w-[1760px] items-center gap-2.5 px-[clamp(20px,2.4vw,40px)]">
            <InventaMark size={32} />
            <span className="font-display text-[22px] font-semibold text-cream">Inventa</span>
          </div>
          <div aria-hidden className="h-[26px] bg-steel shadow-[inset_0_7px_0_#98aaa2]" />
        </div>
        <div className="mx-auto max-w-lg px-6 py-20">
        <EmptyState
          title="Usaha ini tidak ada di akunmu"
          body={`${user.name} tidak tergabung di usaha dengan alamat “${slug}”. Data tiap usaha terpisah, jadi halaman ini tidak bisa dibuka dari akun ini.`}
          action={
            <Link href="/app" className="font-semibold text-teal underline underline-offset-2">
              Buka usaha kamu
            </Link>
          }
        />
        </div>
      </div>
    );
  }

  return (
    <TenantContext value={{ tenant, today }}>
      <Shell tenant={tenant} taskCount={today.status === "ready" ? today.data.summary.count : undefined}>
        {today.status === "error" ? (
          <div className="mx-auto max-w-2xl px-6 py-16">
            <ErrorState title="Data usaha tidak bisa dimuat" error={today.error} onRetry={today.reload} />
          </div>
        ) : (
          children
        )}
      </Shell>
    </TenantContext>
  );
}
