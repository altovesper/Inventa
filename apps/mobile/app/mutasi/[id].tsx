import { addDays, allocateFefo, formatDate, formatNumber } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, EmptyState, SheetHeader, Stepper, success, tap, warn } from "@/components/ui";
import { type IssueReason, type MovementEvent, demoNow, localId } from "@/data/events";
import { defaultExpiry, newBatchNo } from "@/data/selectors";
import { useStore } from "@/data/store";
import { color, font, hairline, radius, type } from "@/theme";

const REASONS: { key: IssueReason; label: string }[] = [
  { key: "sale", label: "Terjual" },
  { key: "usage", label: "Dipakai" },
  { key: "damaged", label: "Rusak" },
];

export default function StockMovement() {
  const params = useLocalSearchParams<{ id: string; arah?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { view, rows, me, record, today } = useStore();
  const product = view.products.find((p) => p.id === params.id);
  const [direction, setDirection] = useState<"masuk" | "keluar">(params.arah === "keluar" ? "keluar" : "masuk");
  const [inPacks, setInPacks] = useState(direction === "masuk" && !!product?.orderUnit);
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState<IssueReason>("sale");
  const [expiresOn, setExpiresOn] = useState(() => (product ? defaultExpiry(rows, product.id, today) : today));
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const factor = inPacks && product?.orderUnit ? product.orderUnit.factor : 1;
  const baseQty = qty * factor;

  // FEFO preview: which batches the stock would come from, before saving.
  const plan = useMemo(() => {
    if (!product || direction !== "keluar" || baseQty <= 0) return null;
    if (!product.trackExpiry) return { allocations: [], shortfall: Math.max(0, baseQty - product.onHand), skippedExpired: [] };
    const received = new Map(rows.batches.map((b) => [b.id!, new Date(b.receivedAt as Date).toISOString()]));
    return allocateFefo(
      view.batches
        .filter((b) => b.productId === product.id)
        .map((b) => ({ batchId: b.batchId, batchNo: b.batchNo, expiresOn: b.expiresOn, receivedAt: received.get(b.batchId) ?? "", qty: b.qty })),
      baseQty,
      today,
    );
  }, [product, direction, baseQty, view.batches, rows.batches, today]);

  if (!product) {
    return (
      <View style={{ flex: 1, backgroundColor: color.paper }}>
        <SheetHeader eyebrow="Mutasi stok" title="Produk tidak ditemukan" onClose={close} />
        <EmptyState title="Tidak ada di usaha ini." body={`Produk ini bukan milik ${me.tenantName}.`} />
      </View>
    );
  }

  const unitLabel = inPacks && product.orderUnit ? product.orderUnit.unit : product.baseUnit;
  const short = plan !== null && plan.shortfall > 0;
  const available = product.trackExpiry ? view.batches.filter((b) => b.productId === product.id && b.expiresOn >= today).reduce((a, b) => a + b.qty, 0) : product.onHand;

  const save = () => {
    if (short) {
      warn();
      return;
    }
    const base: Omit<MovementEvent, "type" | "lines" | "newBatches" | "reference"> = {
      kind: "movement",
      id: localId("mv"),
      tenantId: me.tenantId,
      userId: me.userId,
      at: demoNow(),
    };
    const amount = `${formatNumber(qty)} ${unitLabel}`;
    if (direction === "masuk") {
      const batch = product.trackExpiry
        ? { id: localId("batch"), productId: product.id, batchNo: newBatchNo(product.sku, today, new Set(rows.batches.map((b) => b.batchNo))), expiresOn }
        : null;
      record(
        {
          ...base,
          type: "receipt",
          reference: "Stok masuk lewat ponsel",
          lines: [{ productId: product.id, batchId: batch?.id ?? null, qtyDelta: baseQty, unitCost: product.unitCost }],
          newBatches: batch ? [batch] : [],
        },
        `${amount} ${product.name} masuk stok.`,
      );
    } else {
      const lines = product.trackExpiry
        ? plan!.allocations.map((a) => ({ productId: product.id, batchId: a.batchId, qtyDelta: -a.qty, unitCost: product.unitCost }))
        : [{ productId: product.id, batchId: null, qtyDelta: -baseQty, unitCost: product.unitCost }];
      record(
        { ...base, type: "issue", issueReason: reason, reference: "Stok keluar lewat ponsel", lines, newBatches: [] },
        `${amount} ${product.name} keluar (${REASONS.find((r) => r.key === reason)!.label.toLowerCase()}).`,
      );
    }
    success();
    close();
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <SheetHeader eyebrow={`${product.sku} · stok ${formatNumber(product.onHand)} ${product.baseUnit}`} title={product.name} onClose={close} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20 }} keyboardShouldPersistTaps="handled">
        <Segmented
          label="Arah mutasi"
          value={direction}
          options={[
            { key: "masuk", label: "Masuk" },
            { key: "keluar", label: "Keluar" },
          ]}
          onChange={(d) => {
            setDirection(d);
            if (d === "keluar") setInPacks(false);
          }}
        />

        {product.orderUnit ? (
          <Segmented
            label="Satuan"
            value={inPacks ? "pack" : "base"}
            options={[
              { key: "base", label: product.baseUnit },
              { key: "pack", label: `${product.orderUnit.unit} isi ${formatNumber(product.orderUnit.factor)}` },
            ]}
            onChange={(v) => setInPacks(v === "pack")}
          />
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={type.label}>Jumlah</Text>
          <Stepper label="jumlah" value={qty} onChange={setQty} unit={unitLabel} min={1} />
          {factor > 1 ? (
            <Text style={type.mono}>
              = {formatNumber(baseQty)} {product.baseUnit}
            </Text>
          ) : null}
        </View>

        {direction === "keluar" ? (
          <View style={{ gap: 8 }}>
            <Text style={type.label}>Alasan</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {REASONS.map((r) => {
                const on = reason === r.key;
                return (
                  <Pressable
                    key={r.key}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      tap();
                      setReason(r.key);
                    }}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text style={[styles.chipText, on && { color: color.sheet }]}>{r.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {direction === "masuk" && product.trackExpiry ? (
          <View style={styles.expiry}>
            <View style={{ flex: 1 }}>
              <Text style={type.label}>Kedaluwarsa batch baru</Text>
              <Text style={styles.expiryDate}>{formatDate(expiresOn, { weekday: true })}</Text>
            </View>
            {[-1, 1].map((d) => (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={d < 0 ? "Mundurkan satu hari" : "Majukan satu hari"}
                onPress={() => setExpiresOn(addDays(expiresOn, d))}
                style={styles.dayBtn}
              >
                <Text style={styles.dayText}>{d < 0 ? "−1" : "+1"}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {direction === "keluar" && plan ? (
          short ? (
            <View style={[styles.notice, { backgroundColor: color.rustSoft, borderColor: color.rust }]} accessibilityRole="alert">
              <Text style={[type.strong, { color: color.rust }]}>Stok tidak cukup.</Text>
              <Text style={type.body}>
                Yang bisa dikeluarkan hanya {formatNumber(available)} {product.baseUnit}. Kurangi jumlahnya, atau hitung ulang lewat Opname bila rak berisi lebih banyak.
              </Text>
            </View>
          ) : product.trackExpiry ? (
            <View style={styles.notice}>
              <Text style={type.label}>Diambil dari (kedaluwarsa duluan)</Text>
              {plan.allocations.map((a) => {
                const b = view.batches.find((x) => x.batchId === a.batchId);
                return (
                  <View key={a.batchId} style={styles.alloc}>
                    <Text style={[type.mono, { color: color.ink, flex: 1 }]}>{a.batchNo}</Text>
                    <Text style={type.bodySmall}>{b ? formatDate(b.expiresOn) : ""}</Text>
                    <Text style={styles.allocQty}>
                      {formatNumber(a.qty)} {product.baseUnit}
                    </Text>
                  </View>
                );
              })}
              {plan.skippedExpired.length > 0 ? (
                <Text style={[type.bodySmall, { color: color.rust }]}>
                  Batch {plan.skippedExpired.map((x) => x.batchNo).join(", ")} sudah lewat tanggal dan tidak ikut dikeluarkan.
                </Text>
              ) : null}
            </View>
          ) : null
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label={`${direction === "masuk" ? "Simpan stok masuk" : "Simpan stok keluar"} · ${formatNumber(qty)} ${unitLabel}`}
          icon={direction === "masuk" ? ArrowDownToLine : ArrowUpFromLine}
          variant={direction === "masuk" ? "primary" : "secondary"}
          disabled={short}
          onPress={save}
        />
        <Text style={[type.bodySmall, { fontSize: 13, marginTop: 8, textAlign: "center" }]}>Bisa dibatalkan dari notifikasi setelah disimpan.</Text>
      </View>
    </View>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={type.label}>{label}</Text>
      <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o, i) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                onChange(o.key);
              }}
              style={[styles.segmentItem, i > 0 && { borderLeftWidth: hairline, borderLeftColor: color.ink }, on && { backgroundColor: color.ink }]}
            >
              <Text style={[styles.segmentText, on && { color: color.sheet }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: "row", borderWidth: hairline, borderColor: color.ink, borderRadius: radius.sm, overflow: "hidden", backgroundColor: color.sheet },
  segmentItem: { flex: 1, height: 48, alignItems: "center", justifyContent: "center" },
  segmentText: { fontFamily: font.bodySemi, fontSize: 15.5, color: color.ink },
  chip: { flex: 1, height: 48, borderRadius: radius.sm, borderWidth: hairline, borderColor: color.ink, alignItems: "center", justifyContent: "center", backgroundColor: color.sheet },
  chipOn: { backgroundColor: color.ink },
  chipText: { fontFamily: font.bodySemi, fontSize: 15, color: color.ink },
  expiry: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: color.ochreSoft },
  expiryDate: { fontFamily: font.display, fontSize: 19, color: color.ink, marginTop: 2 },
  dayBtn: { width: 52, height: 48, borderRadius: radius.sm, borderWidth: hairline, borderColor: color.ink, backgroundColor: color.sheet, alignItems: "center", justifyContent: "center" },
  dayText: { fontFamily: font.monoMedium, fontSize: 15, color: color.ink },
  notice: { gap: 8, padding: 14, borderRadius: radius.md, borderWidth: hairline, borderColor: color.line, backgroundColor: color.sheet },
  alloc: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 },
  allocQty: { fontFamily: font.display, fontSize: 16, color: color.ink, minWidth: 60, textAlign: "right", fontVariant: ["tabular-nums"] },
  footer: { borderTopWidth: hairline, borderTopColor: color.ink, backgroundColor: color.sheet, paddingHorizontal: 16, paddingTop: 12 },
});
