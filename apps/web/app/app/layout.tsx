"use client";

import { APP_WRAP } from "@/components/stockroom";
import { Button, InventaMark, Skeleton, cx } from "@/components/ui";
import { DataProvider } from "@/lib/data";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider
      fallback={<BootScreen />}
      failure={(error, retry) => (
        <div className="mx-auto max-w-xl px-6 py-24" role="alert">
          <InventaMark size={40} tone="light" />
          <h1 className="mt-6 text-[36px] font-bold leading-10">Basis data tidak bisa dibuka.</h1>
          <p className="mt-3 text-[15px] leading-6 text-muted">
            Inventa menjalankan Postgres langsung di browser. Biasanya ini terjadi di mode penyamaran atau bila penyimpanan browser
            penuh. Coba lagi, atau buka di jendela biasa.
          </p>
          <p className="mt-4 rounded-xs bg-sheet px-3 py-2 font-mono text-[12px] text-muted shadow-[0_0_0_1px_#e3dccb]">
            {error.message}
          </p>
          <Button className="mt-6" variant="primary" size="lg" onClick={retry}>
            Coba buka lagi
          </Button>
        </div>
      )}
    >
      {children}
    </DataProvider>
  );
}

/** Shaped like the app it is loading, so nothing jumps when it arrives. */
function BootScreen() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-label="Memuat Inventa">
      <div className="wall">
        <div className={cx(APP_WRAP, "flex h-[64px] items-center gap-2.5")}>
          <InventaMark size={32} />
          <span className="font-display text-[22px] font-semibold text-cream">Inventa</span>
          <span className="ml-auto text-[13px] text-cream-dim">Menyiapkan Postgres di browser…</span>
        </div>
        <div className={cx(APP_WRAP, "space-y-3 pb-6 pt-7")}>
          <div className="h-10 w-[620px] max-w-full rounded-xs bg-white/10" />
          <div className="h-5 w-[480px] max-w-full rounded-xs bg-white/10" />
        </div>
        <div className="h-[110px] bg-black/15" />
        <div className="h-[26px] bg-steel" />
      </div>
      <div className={cx(APP_WRAP, "mt-7 grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_448px]")}>
        <div className="sheet">
          <div className="px-5 py-5">
            <Skeleton className="h-6 w-72 max-w-full" />
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex h-[118px] items-center gap-4 border-t border-line-soft px-4 sm:h-[92px] sm:px-5">
              <Skeleton className="h-[44px] w-[46px]" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3.5 w-32 max-w-full" />
                <Skeleton className="h-5 w-96 max-w-full" />
              </div>
              <Skeleton className="hidden h-6 w-28 sm:block" />
            </div>
          ))}
        </div>
        <Skeleton className="h-[520px] w-full rounded-sm" />
      </div>
    </div>
  );
}
