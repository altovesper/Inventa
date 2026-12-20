"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EmptyState } from "@/components/ui";
import { useData } from "@/lib/data";

export default function AppIndex() {
  const { tenants, user } = useData();
  const router = useRouter();
  const first = tenants[0];

  useEffect(() => {
    if (first) router.replace(`/app/${first.slug}/hari-ini`);
  }, [first, router]);

  if (first) return null;
  return (
    <div className="mx-auto max-w-lg px-6 py-24">
      <EmptyState title="Belum ada usaha" body={`${user.name} belum tergabung di usaha mana pun.`} />
    </div>
  );
}
