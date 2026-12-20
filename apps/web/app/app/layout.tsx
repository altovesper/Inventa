"use client";

import { Button, InventaMark, Skeleton } from "@/components/ui";
import { DataProvider } from "@/lib/data";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider
      fallback={<BootScreen />}
      failure={(error, retry) => (
        <div className="mx-auto max-w-xl px-6 py-24" role="alert">
          <p className="eyebrow">Gagal memulai</p>
          <h1 className="mt-4 text-[36px] font-bold leading-10">Basis data demo tidak bisa dibuka.</h1>
          <p className="mt-3 text-[15px] leading-6 text-muted">
            Inventa menjalankan Postgres langsung di browser. Biasanya ini terjadi di mode penyamaran atau bila penyimpanan browser
            penuh. Coba lagi, atau buka di jendela biasa.
          </p>
          <p className="mt-4 rounded-sm border-[1.5px] border-dashed border-ink/30 bg-sheet px-3 py-2 font-mono text-[12px] text-muted">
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
      <div className="bg-pine">
        <div className="mx-auto flex h-[68px] max-w-[1520px] items-center gap-3 px-8">
          <InventaMark size={38} />
          <span className="font-display text-[23px] font-bold text-sheet">
            Inventa
          </span>
          <span className="ml-auto font-mono text-[12px] text-sheet/70">Menyiapkan Postgres di browser…</span>
        </div>
      </div>
      <div className="barcode" aria-hidden />
      <div className="mx-auto w-full max-w-[1520px] px-8 pt-[76px]">
        <Skeleton className="h-4 w-52" />
        <Skeleton className="mt-5 h-12 w-[560px]" />
        <Skeleton className="mt-4 h-5 w-[480px]" />
        <div className="mt-14 grid grid-cols-[minmax(0,1fr)_448px] gap-8">
          <div className="space-y-px rounded-md border-[1.5px] border-ink/15">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 border-b-[1.5px] border-ink/10 px-5 py-5">
                <Skeleton className="size-[34px]" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-96" />
                </div>
                <Skeleton className="h-6 w-28" />
              </div>
            ))}
          </div>
          <Skeleton className="h-[420px] w-full rounded-md" />
        </div>
      </div>
    </div>
  );
}
