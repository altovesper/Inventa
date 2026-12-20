import { type ReorderTask, draftsFromTasks, formatDate, formatNumber, formatRupiah, whatsappLink, whatsappMessage } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ClipboardList, MessageCircle, PackageX, Clock3, Check } from "lucide-react-native";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Card, EmptyState, SheetHeader, success } from "@/components/ui";
import { demoNow, localId, tomorrow } from "@/data/events";
import { nextOrderNumber } from "@/data/selectors";
import { useStore } from "@/data/store";
import { KIND, color, font, hairline, radius, type } from "@/theme";

export default function TaskScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { view, rows, me, record, today } = useStore();
  const task = view.tasks.find((t) => t.key === key);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (!task) {
    return (
      <View style={{ flex: 1, backgroundColor: color.paper }}>
        <SheetHeader eyebrow="Tugas" title="Tugas ini sudah selesai" onClose={close} />
        <EmptyState
          title="Sudah tidak ada di daftar."
          body="Tugas ini sudah dikerjakan atau ditunda, jadi hilang dari daftar kerja hari ini."
          action={<Button label="Kembali ke Beranda" onPress={close} variant="secondary" />}
        />
      </View>
    );
  }

  const kind = KIND[task.kind];
  const product = view.products.find((p) => p.id === task.productId)!;
  const canOrder = me.role === "owner" || me.role === "manager";
  const [amount, ...rest] = task.impactLabel.split(" ");

  const snooze = () => {
    record({ kind: "snooze", id: localId("snooze"), tenantId: me.tenantId, taskKey: task.key, until: tomorrow() }, "Ditunda sampai besok.");
    close();
  };

  // Every reorder for this supplier goes into one message, like the web app.
  const draft =
    task.kind === "reorder" && task.supplierId
      ? draftsFromTasks(
          view.tasks.filter((t): t is ReorderTask => t.kind === "reorder" && t.supplierId === task.supplierId),
          view.products,
          rows.suppliers.map((s) => ({ id: s.id!, name: s.name, contactName: s.contactName ?? null, whatsappPhone: s.whatsappPhone ?? null, leadTimeDays: s.leadTimeDays ?? 2 })),
          today,
        ).drafts[0]
      : undefined;
  const supplier = draft ? rows.suppliers.find((s) => s.id === draft.supplierId) : undefined;

  const sendOrder = () => {
    if (!draft || !supplier) return;
    const number = nextOrderNumber(rows);
    const message = whatsappMessage(draft, {
      businessName: me.tenantName,
      orderNumber: number,
      contactName: supplier.contactName ?? null,
      senderName: me.userName.split(" ")[0]!,
    });
    record(
      {
        kind: "order",
        id: localId("po"),
        tenantId: me.tenantId,
        userId: me.userId,
        at: demoNow(),
        supplierId: draft.supplierId,
        number,
        expectedOn: draft.expectedOn,
        message,
        lines: draft.lines.map((l) => {
          const p = view.products.find((x) => x.id === l.productId)!;
          return { productId: l.productId, qty: l.qty, unit: l.unit, factor: l.baseQty / l.qty, unitCost: p.unitCost };
        }),
      },
      `${number} tercatat terkirim ke ${draft.supplierName}.`,
    );
    success();
    if (supplier.whatsappPhone) Linking.openURL(whatsappLink(supplier.whatsappPhone, message)).catch(() => {});
    close();
  };

  const writeOff = () => {
    if (task.kind !== "expiry") return;
    record(
      {
        kind: "movement",
        id: localId("mv"),
        tenantId: me.tenantId,
        userId: me.userId,
        at: demoNow(),
        type: "issue",
        issueReason: "expired",
        reference: `Tarik batch ${task.batchNo}`,
        lines: [{ productId: task.productId, batchId: task.batchId, qtyDelta: -task.qtyAtRisk, unitCost: product.unitCost }],
        newBatches: [],
      },
      `${formatNumber(task.qtyAtRisk)} ${product.baseUnit} ${task.batchNo} dikeluarkan dari stok.`,
    );
    success();
    close();
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <SheetHeader eyebrow={`${kind.label} · ${product.sku}`} title={task.title} accent={kind.fg} onClose={close} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 32 }}>
        <View style={styles.impact}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <View>
              <Text style={styles.amount}>{amount}</Text>
              <View style={styles.tally} />
              <View style={[styles.tally, { marginTop: 2 }]} />
            </View>
            <Text style={type.bodySmall}>{rest.join(" ")}</Text>
          </View>
          <Text style={[type.body, { marginTop: 10 }]}>{task.detail}</Text>
          <Text style={[type.mono, { marginTop: 6 }]}>Tenggat {formatDate(task.dueOn, { weekday: true })}</Text>
        </View>

        {task.kind === "reorder" ? (
          canOrder && draft && supplier ? (
            <Card accent={color.teal}>
              <View style={{ padding: 14, gap: 4 }}>
                <Text style={type.label}>Pesanan ke {draft.supplierName}</Text>
                {draft.lines.map((l) => (
                  <View key={l.productId} style={styles.line}>
                    <Text style={[type.body, { flex: 1 }]} numberOfLines={2}>
                      {l.name}
                    </Text>
                    <Text style={styles.lineQty}>
                      {formatNumber(l.qty)} {l.unit}
                    </Text>
                  </View>
                ))}
                <Text style={[type.bodySmall, { marginTop: 6 }]}>
                  Datang paling lambat {formatDate(draft.expectedOn, { weekday: true })}. WhatsApp hanya membuka draf; kamu yang menekan kirim.
                </Text>
              </View>
              <View style={{ padding: 14, paddingTop: 0 }}>
                <Button label="Kirim lewat WhatsApp" icon={MessageCircle} onPress={sendOrder} />
              </View>
            </Card>
          ) : (
            <View style={styles.note}>
              <Text style={type.body}>
                Pesanan dibuat oleh pemilik atau manajer. Setelah dikirim, pesanan muncul di <Text style={type.strong}>Barang datang</Text> untuk kamu
                terima.
              </Text>
            </View>
          )
        ) : null}

        {task.kind === "expiry" && task.expired ? (
          <Button label={`Keluarkan ${formatNumber(task.qtyAtRisk)} ${product.baseUnit} dari stok`} icon={PackageX} variant="danger" onPress={writeOff} />
        ) : null}
        {task.kind === "expiry" && !task.expired ? (
          <Button label="Sudah dipajang di depan atau didiskon" icon={Check} onPress={snooze} />
        ) : null}
        {task.kind === "recount" ? (
          <Button
            label="Hitung sekarang"
            icon={ClipboardList}
            onPress={() => {
              close();
              router.navigate({ pathname: "/opname", params: { fokus: task.productId } });
            }}
          />
        ) : null}

        <View style={{ gap: 10 }}>
          <Text style={type.h3}>Kenapa angka ini</Text>
          {task.why.map((w, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 10 }}>
              <View style={styles.step}>
                <Text style={styles.stepText}>{i + 1}</Text>
              </View>
              <Text style={[type.body, { flex: 1, fontSize: 15 }]}>{w}</Text>
            </View>
          ))}
        </View>

        <Button label="Tunda sampai besok" icon={Clock3} variant="secondary" onPress={snooze} />
        <Text style={[type.bodySmall, { fontSize: 13 }]}>Tugas yang ditunda muncul lagi besok pagi bila masalahnya belum selesai.</Text>
        <Text style={[type.mono, { fontSize: 12 }]}>Nilai dipertaruhkan dihitung dari {formatRupiah(product.unitCost)} per {product.baseUnit} (harga beli rata-rata).</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  impact: { backgroundColor: color.sheet, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.md, padding: 16 },
  amount: { fontFamily: font.display, fontSize: 34, color: color.ink, fontVariant: ["tabular-nums"] },
  tally: { height: 1.5, backgroundColor: color.rust },
  line: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 40, borderBottomWidth: 1, borderBottomColor: color.lineSoft },
  lineQty: { fontFamily: font.display, fontSize: 18, color: color.ink, fontVariant: ["tabular-nums"] },
  note: { borderWidth: hairline, borderStyle: "dashed", borderColor: color.faint, borderRadius: radius.md, padding: 14, backgroundColor: color.sheet },
  step: { width: 24, height: 24, borderRadius: 12, borderWidth: hairline, borderColor: color.ink, alignItems: "center", justifyContent: "center", marginTop: 1 },
  stepText: { fontFamily: font.mono, fontSize: 12, color: color.ink },
});
