import { addDays, formatDate, formatNumber, formatRupiah } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, PackageCheck } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, EmptyState, SheetHeader, Stepper, success, tap } from "@/components/ui";
import { type MovementEvent, demoNow, localId } from "@/data/events";
import { arrivalLabel, defaultExpiry, newBatchNo, openOrders } from "@/data/selectors";
import { useStore } from "@/data/store";
import { color, font, hairline, radius, type } from "@/theme";

interface Draft {
  on: boolean;
  qty: number;
  expiresOn: string | null;
}

export default function ReceiveOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
      <View style={{ flex: 1, backgroundColor: color.paper }}>
        <SheetHeader eyebrow="Barang datang" title="Pesanan sudah diterima" onClose={close} />
        <EmptyState
          title="Tidak ada yang menunggu."
          body="Semua barang di pesanan ini sudah masuk stok, atau pesanannya dibatalkan."
          action={<Button label="Kembali" variant="secondary" onPress={close} />}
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
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <SheetHeader eyebrow={`Barang datang · ${order.number}`} title={order.supplierName} onClose={close} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 24 }}>
        <Text style={[styles.arrival, arrival.late && { color: color.rust }]}>{arrival.text}</Text>
        <Text style={type.bodySmall}>Centang yang benar-benar datang. Ubah jumlahnya bila kurang dari pesanan; sisanya tetap menunggu.</Text>

        {order.lines.map((l) => {
          const d = drafts[l.id]!;
          return (
            <View key={l.id} style={[styles.line, !d.on && { opacity: 0.6 }]}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: d.on }}
                accessibilityLabel={`${l.name}, ${formatNumber(l.remaining)} ${l.unit} dipesan`}
                onPress={() => {
                  tap();
                  update(l.id, { on: !d.on });
                }}
                style={styles.lineHead}
              >
                <View style={[styles.box, d.on && styles.boxOn]}>{d.on ? <Check size={18} color={color.white} strokeWidth={3} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={type.strong}>{l.name}</Text>
                  <Text style={type.mono}>
                    {l.sku} · dipesan {formatNumber(l.remaining)} {l.unit}
                    {l.factor > 1 ? ` (isi ${formatNumber(l.factor)})` : ""}
                  </Text>
                </View>
              </Pressable>
              {d.on ? (
                <View style={{ gap: 10, paddingHorizontal: 14, paddingBottom: 14 }}>
                  <Stepper label={`jumlah ${l.name}`} value={d.qty} unit={l.unit} onChange={(qty) => update(l.id, { qty: Math.min(qty, l.remaining) })} />
                  {d.expiresOn ? (
                    <View style={styles.expiry}>
                      <View style={{ flex: 1 }}>
                        <Text style={type.label}>Kedaluwarsa batch baru</Text>
                        <Text style={styles.expiryDate}>{formatDate(d.expiresOn, { weekday: true })}</Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Mundurkan tanggal kedaluwarsa satu hari"
                        onPress={() => update(l.id, { expiresOn: addDays(d.expiresOn!, -1) })}
                        style={styles.dayBtn}
                      >
                        <Text style={styles.dayText}>−1</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Majukan tanggal kedaluwarsa satu hari"
                        onPress={() => update(l.id, { expiresOn: addDays(d.expiresOn!, 1) })}
                        style={styles.dayBtn}
                      >
                        <Text style={styles.dayText}>+1</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
          <Text style={type.bodySmall}>Perkiraan nilai masuk</Text>
          <Text style={styles.value}>{formatRupiah(value)}</Text>
        </View>
        <Button
          label={chosen.length === 0 ? "Pilih barang yang datang" : `Terima ${chosen.length} barang ke stok`}
          icon={PackageCheck}
          disabled={chosen.length === 0}
          onPress={receive}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  arrival: { fontFamily: font.monoMedium, fontSize: 13, color: color.teal },
  line: { backgroundColor: color.sheet, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.md, overflow: "hidden" },
  lineHead: { flexDirection: "row", gap: 12, alignItems: "center", padding: 14, minHeight: 64 },
  box: { width: 28, height: 28, borderRadius: radius.xs, borderWidth: hairline, borderColor: color.ink, alignItems: "center", justifyContent: "center", backgroundColor: color.sheet },
  boxOn: { backgroundColor: color.teal, borderColor: color.teal },
  expiry: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: radius.sm, backgroundColor: color.ochreSoft },
  expiryDate: { fontFamily: font.display, fontSize: 18, color: color.ink, marginTop: 2 },
  dayBtn: { width: 48, height: 44, borderRadius: radius.sm, borderWidth: hairline, borderColor: color.ink, backgroundColor: color.sheet, alignItems: "center", justifyContent: "center" },
  dayText: { fontFamily: font.monoMedium, fontSize: 15, color: color.ink },
  footer: { borderTopWidth: hairline, borderTopColor: color.ink, backgroundColor: color.sheet, paddingHorizontal: 16, paddingTop: 12 },
  value: { fontFamily: font.display, fontSize: 18, color: color.ink, fontVariant: ["tabular-nums"] },
});
