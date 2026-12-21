import { allocateFefo, formatDate, formatNumber } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { success, warn } from "@/components/haptics";
import { ActionBar, EmptyState, ExpiryField, Group, Notice, Row, Section, Segmented, SheetHeader, Stepper } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { type IssueReason, type MovementEvent, demoNow, localId } from "@/data/events";
import { defaultExpiry, newBatchNo } from "@/data/selectors";
import { useStore } from "@/data/store";

const REASONS: { key: IssueReason; label: string }[] = [
  { key: "sale", label: "Terjual" },
  { key: "usage", label: "Dipakai" },
  { key: "damaged", label: "Rusak" },
];

export default function StockMovement() {
  const params = useLocalSearchParams<{ id: string; arah?: string }>();
  const router = useRouter();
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
      <View className="bg-background flex-1">
        <SheetHeader kicker="Mutasi stok" title="Produk tidak ditemukan" onClose={close} />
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
    <View className="bg-background flex-1">
      <SheetHeader kicker={`${product.sku} · stok ${formatNumber(product.onHand)} ${product.baseUnit}`} title={product.name} onClose={close} />
      <ScrollView contentContainerClassName="gap-6 p-4 pb-8" keyboardShouldPersistTaps="handled">
        <Segmented
          label="Arah mutasi"
          value={direction}
          options={[
            { key: "masuk", label: "Stok masuk" },
            { key: "keluar", label: "Stok keluar" },
          ]}
          onChange={(d) => {
            setDirection(d);
            if (d === "keluar") setInPacks(false);
          }}
        />

        <Section title="Jumlah">
          {product.orderUnit ? (
            <Segmented
              label="Satuan"
              value={inPacks ? "pack" : "base"}
              options={[
                { key: "base", label: `Per ${product.baseUnit}` },
                { key: "pack", label: `Per ${product.orderUnit.unit} (isi ${formatNumber(product.orderUnit.factor)})` },
              ]}
              onChange={(v) => setInPacks(v === "pack")}
            />
          ) : null}
          <Stepper label="jumlah" value={qty} onChange={setQty} unit={unitLabel} min={1} />
          {factor > 1 ? (
            <Text variant="small" className="px-1">
              Sama dengan {formatNumber(baseQty)} {product.baseUnit}
            </Text>
          ) : null}
        </Section>

        {direction === "keluar" ? (
          <Section title="Alasan">
            <Segmented label="Alasan" value={reason} onChange={setReason} options={REASONS} />
          </Section>
        ) : null}

        {direction === "masuk" && product.trackExpiry ? <ExpiryField value={expiresOn} onChange={setExpiresOn} /> : null}

        {direction === "keluar" && plan ? (
          short ? (
            <Notice tone="reorder" title="Stok tidak cukup.">
              {`Yang bisa dikeluarkan hanya ${formatNumber(available)} ${product.baseUnit}. Kurangi jumlahnya, atau hitung ulang lewat Opname bila rak berisi lebih banyak.`}
            </Notice>
          ) : product.trackExpiry ? (
            <Section title="Diambil dari batch" aside="kedaluwarsa duluan">
              <Group>
                {plan.allocations.map((a, i) => {
                  const b = view.batches.find((x) => x.batchId === a.batchId);
                  return (
                    <Row key={a.batchId} first={i === 0}>
                      <View className="flex-1 gap-0.5">
                        <Text variant="code" className="text-foreground">
                          {a.batchNo}
                        </Text>
                        <Text variant="small">{b ? `Kedaluwarsa ${formatDate(b.expiresOn)}` : ""}</Text>
                      </View>
                      <Text className="font-display text-[17px]">
                        {formatNumber(a.qty)} <Text variant="small">{product.baseUnit}</Text>
                      </Text>
                    </Row>
                  );
                })}
              </Group>
              {plan.skippedExpired.length > 0 ? (
                <Text variant="small" className="text-reorder px-1">
                  Batch {plan.skippedExpired.map((x) => x.batchNo).join(", ")} sudah lewat tanggal dan tidak ikut dikeluarkan.
                </Text>
              ) : null}
            </Section>
          ) : null
        ) : null}
      </ScrollView>
      <ActionBar>
        <Button
          size="lg"
          icon={direction === "masuk" ? ArrowDownToLine : ArrowUpFromLine}
          label={`${direction === "masuk" ? "Simpan stok masuk" : "Simpan stok keluar"} · ${formatNumber(qty)} ${unitLabel}`}
          disabled={short}
          onPress={save}
        />
        <Text variant="small" className="text-center">
          Bisa dibatalkan dari notifikasi setelah disimpan.
        </Text>
      </ActionBar>
    </View>
  );
}
