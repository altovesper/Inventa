"use client";

import { Button, Skeleton } from "@/components/ui";
import { DataProvider } from "@/lib/data";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider
      fallback={<BootScreen />}
      failure={(error, retry) => (
        <div className="mx-auto max-w-lg px-6 py-24" role="alert">
          <p className="eyebrow">Gagal memulai</p>
          <h1 className="mt-2 font-display text-[22px] font-semibold">Basis data demo tidak bisa dibuka</h1>
          <p className="mt-2 text-ink-2">
            Inventa menjalankan Postgres langsung di browser. Biasanya ini terjadi di mode penyamaran atau bila penyimpanan
            browser penuh. Coba lagi, atau buka di jendela biasa.
          </p>
          <p className="mt-3 font-mono text-[12px] text-ink-3">{error.message}</p>
          <Button className="mt-5" variant="primary" onClick={retry}>
            Coba lagi
          </Button>
        </div>
      )}
    >
      {children}
    </DataProvider>
  );
}

/** Shaped like the app it is loading, so the layout does not jump. */
function BootScreen() {
  return (
    <div className="grid min-h-dvh grid-cols-[232px_1fr]" aria-busy="true" aria-label="Memuat Inventa">
      <div className="border-r border-line">
        <div className="flex h-14 items-center border-b border-line px-4">
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="space-y-3 p-4">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <div>
        <div className="flex h-14 items-center gap-3 border-b border-line px-8">
          <Skeleton className="h-3 w-28" />
          <p className="ml-auto text-[12px] text-ink-3">Menyiapkan Postgres di browser…</p>
        </div>
        <div className="space-y-4 px-8 py-7">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-8 w-96" />
          <Skeleton className="h-4 w-80" />
          <div className="pt-6">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 border-b border-line py-4">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-80" />
                </div>
                <Skeleton className="h-5 w-24" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
