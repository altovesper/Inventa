import { formatNumber, formatRupiah } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, PackageCheck } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { success, tap } from "@/components/haptics";
import { ActionBar, EmptyState, ExpiryField, SheetHeader, Stepper } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { type MovementEvent, demoNow, localId } from "@/data/events";
import { arrivalLabel, defaultExpiry, newBatchNo, openOrders } from "@/data/selectors";
import { useStore } from "@/data/store";
import { cn } from "@/lib/utils";
import { color } from "@/theme";

interface Draft {
  on: boolean;
  qty: number;
  expiresOn: string | null;
}

export default function ReceiveOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { rows, view, me, record, today } = useStore();
  const order = useMemo(() => openOrders(rows, view).find((o) => o.id === id), [rows, view, id]);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      (order?.lines ?? []).map((l) => [l.id, { on: true, qty: l.remaining, expiresOn: l.trackExpiry ? defaultExpiry(rows, l.productId, today) : null }]),
    ),
  );

  if (!order) {
    return (
      <View className="bg-background flex-1">
        <SheetHeader kicker="Barang datang" title="Pesanan sudah diterima" onClose={close} />
        <EmptyState
          title="Tidak ada yang menunggu."
          body="Semua barang di pesanan ini sudah masuk stok, atau pesanannya dibatalkan."
          action={<Button variant="outline" label="Kembali" onPress={close} />}
        />
      </View>
    );
  }

  const chosen = order.lines.filter((l) => drafts[l.id]?.on && (drafts[l.id]?.qty ?? 0) > 0);
  const value = chosen.reduce((sum, l) => sum + drafts[l.id]!.qty * l.factor * l.unitCost, 0);
  const arrival = arrivalLabel(order.expectedOn, today);
  const update = (lineId: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [lineId]: { ...d[lineId]!, ...patch } }));

  const receive = () => {
    const taken = new Set(rows.batches.map((b) => b.batchNo));
    const newBatches: MovementEvent["newBatches"] = [];
    const lines: MovementEvent["lines"] = [];
    for (const l of chosen) {
      const d = drafts[l.id]!;
      let batchId: string | null = null;
      if (d.expiresOn) {
        const product = view.products.find((p) => p.id === l.productId)!;
        const batchNo = newBatchNo(product.sku, today, taken);
        taken.add(batchNo);
        batchId = localId("batch");
        newBatches.push({ id: batchId, productId: l.productId, batchNo, expiresOn: d.expiresOn });
      }
      lines.push({ productId: l.productId, batchId, qtyDelta: d.qty * l.factor, unitCost: l.unitCost });
    }
    const partial = chosen.length < order.lines.length || chosen.some((l) => drafts[l.id]!.qty < l.remaining);
    record(
      {
        kind: "movement",
        id: localId("mv"),
        tenantId: me.tenantId,
        userId: me.userId,
        at: demoNow(),
        type: "receipt",
        reference: order.number,
        purchaseOrderId: order.id,
        receivedLines: chosen.map((l) => ({ lineId: l.id, qty: drafts[l.id]!.qty })),
        lines,
        newBatches,
      },
      partial ? `Sebagian ${order.number} masuk stok. Sisanya tetap menunggu.` : `${order.number} lengkap, ${chosen.length} barang masuk stok.`,
    );
    success();
    close();
  };

  return (
    <View className="bg-background flex-1">
      <SheetHeader kicker={`Barang datang · ${order.number}`} title={order.supplierName} onClose={close} />
      <ScrollView contentContainerClassName="gap-3 p-4 pb-6">
        <View className="flex-row items-center gap-2">
          <Text className={cn("font-body-semibold text-[14px]", arrival.late ? "text-reorder" : "text-primary")}>{arrival.text}</Text>
          <Text variant="small">· {order.lines.length} barang dipesan</Text>
        </View>
        <Text variant="muted">Centang yang benar-benar datang. Ubah jumlahnya bila kurang dari pesanan; sisanya tetap menunggu.</Text>

        {order.lines.map((l) => {
          const d = drafts[l.id]!;
          return (
            <View key={l.id} className={cn("bg-card overflow-hidden rounded-lg border", d.on ? "border-border" : "border-border opacity-60")}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: d.on }}
                accessibilityLabel={`${l.name}, ${formatNumber(l.remaining)} ${l.unit} dipesan`}
                onPress={() => {
                  tap();
                  update(l.id, { on: !d.on });
                }}
                className="min-h-16 flex-row items-center gap-3 px-4 py-3.5"
              >
                <View className={cn("h-6 w-6 items-center justify-center rounded-[4px] border-[1.5px]", d.on ? "bg-primary border-primary" : "border-input bg-card")}>
                  {d.on ? <Check size={16} color={color.white} strokeWidth={3} /> : null}
                </View>
                <View className="flex-1 gap-0.5">
                  <Text variant="strong">{l.name}</Text>
                  <Text variant="code">
                    {l.sku} · dipesan {formatNumber(l.remaining)} {l.unit}
                    {l.factor > 1 ? ` (isi ${formatNumber(l.factor)})` : ""}
                  </Text>
                </View>
              </Pressable>
              {d.on ? (
                <View className="gap-3 px-4 pb-4">
                  <Stepper label={`jumlah ${l.name}`} value={d.qty} unit={l.unit} onChange={(qty) => update(l.id, { qty: Math.min(qty, l.remaining) })} />
                  {d.expiresOn ? <ExpiryField value={d.expiresOn} onChange={(v) => update(l.id, { expiresOn: v })} /> : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
      <ActionBar>
        <View className="flex-row items-baseline justify-between">
          <Text variant="small">Perkiraan nilai masuk</Text>
          <Text className="font-display text-[17px]">{formatRupiah(value)}</Text>
        </View>
        <Button
          size="lg"
          icon={PackageCheck}
          label={chosen.length === 0 ? "Pilih barang yang datang" : `Terima ${chosen.length} barang ke stok`}
          disabled={chosen.length === 0}
          onPress={receive}
        />
      </ActionBar>
    </View>
  );
}
