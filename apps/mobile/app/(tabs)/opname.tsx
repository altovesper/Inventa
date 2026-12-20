import { formatDate, formatNumber } from "@inventa/domain";
import type { MemoryProduct } from "@inventa/db/memory";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Minus, Plus, ScanLine, Send } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Eyebrow, PineHeader, Stamp, SyncChip, success, tap } from "@/components/ui";
import { type CountEvent, demoNow, localId } from "@/data/events";
import { useStore } from "@/data/store";
import { KIND, color, font, hairline, radius, type } from "@/theme";

export default function Stocktake() {
  const { view, counts, setCount, clearCounts, record, me, events, online } = useStore();
  const router = useRouter();
  const { fokus } = useLocalSearchParams<{ fokus?: string }>();
  const listRef = useRef<FlatList<MemoryProduct>>(null);

  // Products with a recount task first: those are the ones worth walking to.
  const flagged = useMemo(() => new Set(view.tasks.filter((t) => t.kind === "recount").map((t) => t.productId)), [view.tasks]);
  const products = useMemo(
    () => [...view.products].sort((a, b) => Number(flagged.has(b.id)) - Number(flagged.has(a.id)) || a.name.localeCompare(b.name, "id")),
    [view.products, flagged],
  );
  const counted = Object.keys(counts).length;
  const lastSubmitted = [...events].reverse().find((e): e is CountEvent => e.kind === "count" && e.tenantId === me.tenantId);

  useEffect(() => {
    if (!fokus) return;
    const index = products.findIndex((p) => p.id === fokus);
    if (index >= 0) setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.2, animated: true }), 250);
  }, [fokus, products]);

  const submit = () => {
    const lines = Object.entries(counts).map(([productId, countedQty]) => ({
      productId,
      systemQty: view.products.find((p) => p.id === productId)?.onHand ?? 0,
      countedQty,
    }));
    record({ kind: "count", id: localId("count"), tenantId: me.tenantId, userId: me.userId, at: demoNow(), lines });
    clearCounts();
    success();
  };

  return (
    <View style={{ flex: 1 }}>
      <PineHeader>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={styles.title} accessibilityRole="header">
            Opname
          </Text>
          <SyncChip />
        </View>
        <Text style={styles.sub}>Hitung buta: angka sistem disembunyikan agar hitungan jujur. Tetap tersimpan walau tanpa sinyal.</Text>
        <View style={styles.progressRow}>
          <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: products.length, now: counted }}>
            <View style={[styles.fill, { width: `${(counted / Math.max(1, products.length)) * 100}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {counted}/{products.length}
          </Text>
        </View>
      </PineHeader>

      <FlatList
        ref={listRef}
        data={products}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        onScrollToIndexFailed={() => {}}
        contentContainerStyle={{ paddingBottom: counted > 0 ? 150 : 32 }}
        ListHeaderComponent={
          <View style={{ padding: 16, gap: 12 }}>
            {lastSubmitted && counted === 0 ? (
              <View style={styles.sent}>
                <Text style={type.strong}>
                  {lastSubmitted.lines.length} hitungan {online ? "terkirim" : "menunggu sinyal"}.
                </Text>
                <Text style={type.bodySmall}>
                  Manajer meninjau selisihnya di web, lalu menyetujui satu mutasi koreksi. Stok baru berubah setelah disetujui.
                </Text>
                <Text style={type.mono}>Dikirim {formatDate(lastSubmitted.at.slice(0, 10))}</Text>
              </View>
            ) : null}
            <Button label="Pindai untuk menghitung" icon={ScanLine} variant="secondary" onPress={() => router.push({ pathname: "/pindai", params: { mode: "opname" } })} />
            <Eyebrow tone={color.muted}>Setiap pindai menambah 1. Ketik angkanya untuk barang banyak.</Eyebrow>
          </View>
        }
        renderItem={({ item }) => (
          <CountRow product={item} flagged={flagged.has(item.id)} focused={item.id === fokus} value={counts[item.id]} onChange={(v) => setCount(item.id, v)} />
        )}
      />

      {counted > 0 ? (
        <View style={styles.submitBar}>
          <Button label={`Kirim hasil hitung · ${counted} produk`} icon={Send} onPress={submit} />
          <Pressable accessibilityRole="button" onPress={clearCounts} style={{ alignSelf: "center", padding: 10 }}>
            <Text style={styles.reset}>Mulai ulang hitungan</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function CountRow({
  product,
  flagged,
  focused,
  value,
  onChange,
}: {
  product: MemoryProduct;
  flagged: boolean;
  focused: boolean;
  value: number | undefined;
  onChange: (v: number | null) => void;
}) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  useEffect(() => setText(value === undefined ? "" : String(value)), [value]);
  const commit = (raw: string) => {
    const n = Number(raw.replace(",", "."));
    if (raw.trim() === "") onChange(null);
    else if (Number.isFinite(n) && n >= 0) onChange(n);
    else setText(value === undefined ? "" : String(value));
  };
  const step = (d: number) => {
    tap();
    onChange(Math.max(0, (value ?? 0) + d));
  };
  return (
    <View style={[styles.row, focused && { backgroundColor: color.slateSoft }, value !== undefined && { backgroundColor: color.tealSoft }]}>
      <View style={{ flex: 1, gap: 4 }}>
        {flagged ? <Stamp label="Selisih berulang" fg={KIND.recount.fg} bg={KIND.recount.bg} /> : null}
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={type.mono}>
          {product.sku} · {product.baseUnit}
        </Text>
      </View>
      <View style={styles.counter}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Kurangi hitungan ${product.name}`} onPress={() => step(-1)} style={styles.countBtn} disabled={!value}>
          <Minus size={20} color={value ? color.ink : color.faint} strokeWidth={2.5} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          onEndEditing={(e) => commit(e.nativeEvent.text)}
          onBlur={() => commit(text)}
          placeholder="–"
          placeholderTextColor={color.faint}
          keyboardType="decimal-pad"
          selectTextOnFocus
          accessibilityLabel={`Jumlah dihitung ${product.name}`}
          style={styles.countInput}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={`Tambah hitungan ${product.name}`} onPress={() => step(1)} style={[styles.countBtn, styles.countPlus]}>
          <Plus size={20} color={color.white} strokeWidth={2.5} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.display, fontSize: 26, color: color.sheet },
  sub: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: "#FFFDF8CC", marginTop: 6 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: "#FFFFFF26", overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: color.brass },
  progressText: { fontFamily: font.monoMedium, fontSize: 13, color: color.sheet, fontVariant: ["tabular-nums"] },
  sent: { gap: 6, padding: 14, borderWidth: hairline, borderColor: color.teal, borderRadius: radius.md, backgroundColor: color.sheet },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 76,
    borderTopWidth: 1,
    borderTopColor: color.line,
    backgroundColor: color.sheet,
  },
  name: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, color: color.ink },
  counter: { flexDirection: "row", alignItems: "stretch", height: 48, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.sm, overflow: "hidden" },
  countBtn: { width: 46, alignItems: "center", justifyContent: "center", backgroundColor: color.paper },
  countPlus: { backgroundColor: color.teal },
  countInput: {
    width: 62,
    textAlign: "center",
    fontFamily: font.display,
    fontSize: 22,
    color: color.ink,
    backgroundColor: color.sheet,
    borderLeftWidth: hairline,
    borderRightWidth: hairline,
    borderColor: color.ink,
    padding: 0,
  },
  submitBar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: color.paper, borderTopWidth: hairline, borderTopColor: color.ink },
  reset: { fontFamily: font.bodySemi, fontSize: 14, color: color.rust },
});
