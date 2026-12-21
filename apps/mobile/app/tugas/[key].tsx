import { type ReorderTask, draftsFromTasks, formatDate, formatNumber, formatRupiah, whatsappLink, whatsappMessage } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, ClipboardList, Clock3, MessageCircle, PackageX } from "lucide-react-native";
import { Linking, ScrollView, View } from "react-native";
import { success } from "@/components/haptics";
import { ActionBar, EmptyState, Group, Notice, Row, Section, SheetHeader } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { demoNow, localId, tomorrow } from "@/data/events";
import { nextOrderNumber } from "@/data/selectors";
import { useStore } from "@/data/store";
import { KIND } from "@/theme";

export default function TaskScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const { view, rows, me, record, today } = useStore();
  const task = view.tasks.find((t) => t.key === key);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (!task) {
    return (
      <View className="bg-background flex-1">
        <SheetHeader kicker="Tugas" title="Tugas ini sudah selesai" onClose={close} />
        <EmptyState
          title="Sudah tidak ada di daftar."
          body="Tugas ini sudah dikerjakan atau ditunda, jadi hilang dari daftar kerja hari ini."
          action={<Button variant="outline" label="Kembali ke Beranda" onPress={close} />}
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

  const primary =
    task.kind === "reorder" ? (
      canOrder && draft && supplier ? <Button size="lg" icon={MessageCircle} label="Kirim pesanan lewat WhatsApp" onPress={sendOrder} /> : null
    ) : task.kind === "expiry" ? (
      task.expired ? (
        <Button size="lg" variant="destructive" icon={PackageX} label={`Keluarkan ${formatNumber(task.qtyAtRisk)} ${product.baseUnit} dari stok`} onPress={writeOff} />
      ) : (
        <Button size="lg" icon={Check} label="Sudah dipajang di depan" onPress={snooze} />
      )
    ) : (
      <Button
        size="lg"
        icon={ClipboardList}
        label="Hitung sekarang"
        onPress={() => {
          close();
          router.navigate({ pathname: "/opname", params: { fokus: task.productId } });
        }}
      />
    );

  return (
    <View className="bg-background flex-1">
      <SheetHeader kicker={`${kind.label} · ${product.sku}`} tone={task.kind} title={task.title} onClose={close} />
      <ScrollView contentContainerClassName="gap-7 p-4 pb-8">
        <Card>
          <View className="px-4 pb-4 pt-4">
            <Text variant="small">{rest.join(" ").replace(/^./, (c) => c.toUpperCase())}</Text>
            <Text className="font-display mt-0.5 text-[34px] leading-[40px] tracking-tight" style={{ color: kind.fg }}>
              {amount}
            </Text>
            <Text className="mt-2 text-[15px] leading-[22px]">{task.detail}</Text>
          </View>
          <View className="border-border flex-row border-t">
            <View className="border-border flex-1 gap-0.5 border-r px-4 py-3">
              <Text variant="small">Tenggat</Text>
              <Text variant="strong">{formatDate(task.dueOn, { weekday: true })}</Text>
            </View>
            <View className="flex-1 gap-0.5 px-4 py-3">
              <Text variant="small">Stok sekarang</Text>
              <Text variant="strong">
                {formatNumber(product.onHand)} {product.baseUnit}
              </Text>
            </View>
          </View>
        </Card>

        {task.kind === "reorder" ? (
          canOrder && draft && supplier ? (
            <Section title={`Draf pesanan ke ${draft.supplierName}`} aside={`${draft.lines.length} barang`}>
              <Group>
                {draft.lines.map((l, i) => (
                  <Row key={l.productId} first={i === 0}>
                    <Text className="flex-1 text-[15px]" numberOfLines={2}>
                      {l.name}
                    </Text>
                    <Text className="font-display text-[17px]">
                      {formatNumber(l.qty)} <Text variant="small">{l.unit}</Text>
                    </Text>
                  </Row>
                ))}
              </Group>
              <Text variant="small" className="px-1">
                Datang paling lambat {formatDate(draft.expectedOn, { weekday: true })}. WhatsApp hanya membuka draf; kamu yang menekan kirim.
              </Text>
            </Section>
          ) : (
            <Notice title="Pesanan dibuat oleh pemilik atau manajer.">
              Setelah dikirim, pesanan muncul di Barang datang supaya kamu bisa menerimanya.
            </Notice>
          )
        ) : null}

        <Section title="Kenapa angka ini">
          <Group>
            {task.why.map((w, i) => (
              <Row key={i} first={i === 0} inset={52} className="items-start">
                <View className="bg-secondary mt-px h-6 w-6 items-center justify-center rounded-full">
                  <Text className="font-body-semibold text-muted-foreground text-[12px] leading-4">{i + 1}</Text>
                </View>
                <Text className="flex-1 text-[15px] leading-[22px]">{w}</Text>
              </Row>
            ))}
          </Group>
          <Text variant="small" className="px-1">
            Nilai dihitung dari {formatRupiah(product.unitCost)} per {product.baseUnit}, harga beli rata-rata.
          </Text>
        </Section>
      </ScrollView>
      <ActionBar>
        {primary}
        <Button variant="ghost" icon={Clock3} label="Tunda sampai besok" onPress={snooze} />
      </ActionBar>
    </View>
  );
}
