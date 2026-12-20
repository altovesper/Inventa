import { formatNumber } from "@inventa/domain";
import type { MemoryProduct } from "@inventa/db/memory";
import { useRouter } from "expo-router";
import { Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { DaysPill, EmptyState, Eyebrow, PineHeader, SyncChip, tap } from "@/components/ui";
import { useStore } from "@/data/store";
import { color, font, hairline, radius, type } from "@/theme";

type Filter = "all" | "low" | "ordered";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "low", label: "Hampir habis" },
  { key: "ordered", label: "Dalam pesanan" },
];

export default function Products() {
  const { view } = useStore();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const isLow = (p: MemoryProduct) => p.onOrder === 0 && p.forecast.daysLeft !== null && p.forecast.daysLeft <= p.leadTimeDays + p.safetyDays;
  const counts = useMemo(
    () => ({ all: view.products.length, low: view.products.filter(isLow).length, ordered: view.products.filter((p) => p.onOrder > 0).length }),
    [view.products],
  );
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return view.products
      .filter((p) => (filter === "low" ? isLow(p) : filter === "ordered" ? p.onOrder > 0 : true))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode ?? "").includes(q))
      .sort((a, b) => (a.forecast.daysLeft ?? 999) - (b.forecast.daysLeft ?? 999));
  }, [view.products, query, filter]);

  return (
    <View style={{ flex: 1 }}>
      <PineHeader>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={styles.title} accessibilityRole="header">
            Produk
          </Text>
          <SyncChip />
        </View>
        <View style={styles.search}>
          <Search size={18} color={color.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Cari nama, SKU, atau barcode"
            placeholderTextColor={color.faint}
            accessibilityLabel="Cari produk"
            autoCorrect={false}
            returnKeyType="search"
            style={styles.input}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" hitSlop={10} onPress={() => setQuery("")}>
              <X size={18} color={color.muted} />
            </Pressable>
          ) : null}
        </View>
      </PineHeader>

      <View style={styles.filters} accessibilityRole="tablist">
        {FILTERS.map((f) => {
          const on = filter === f.key;
          return (
            <Pressable
              key={f.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                setFilter(f.key);
              }}
              style={[styles.filter, on && styles.filterOn]}
            >
              <Text style={[styles.filterText, on && { color: color.sheet }]}>
                {f.label} <Text style={[styles.filterCount, on && { color: color.sheet }]}>{counts[f.key]}</Text>
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.listHead}>
            <Eyebrow tone={color.muted}>Urut sisa hari</Eyebrow>
            <Eyebrow tone={color.muted}>Stok · cukup untuk</Eyebrow>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            title={query ? `Tidak ada "${query}".` : "Tidak ada produk di sini."}
            body={query ? "Periksa ejaan, atau cari dengan SKU atau barcode." : "Coba saringan lain."}
          />
        }
        renderItem={({ item: p }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${p.name}, stok ${formatNumber(p.onHand)} ${p.baseUnit}`}
            onPress={() => {
              tap();
              router.push({ pathname: "/produk/[id]", params: { id: p.id } });
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.paperDeep }]}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.name} numberOfLines={2}>
                {p.name}
              </Text>
              <Text style={type.mono} numberOfLines={1}>
                {p.sku}
                {p.onOrder > 0 ? <Text style={{ color: color.teal }}> · dipesan {formatNumber(p.onOrder)}</Text> : null}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <Text style={styles.stock}>
                {formatNumber(p.onHand)} <Text style={styles.unit}>{p.baseUnit}</Text>
              </Text>
              <DaysPill days={p.forecast.daysLeft} leadTime={p.leadTimeDays} />
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.display, fontSize: 26, color: color.sheet },
  search: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: color.sheet,
  },
  input: { flex: 1, fontFamily: font.body, fontSize: 16, color: color.ink, height: 48 },
  filters: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  filter: { height: 36, paddingHorizontal: 12, borderRadius: radius.sm, borderWidth: hairline, borderColor: color.ink, justifyContent: "center", backgroundColor: color.sheet },
  filterOn: { backgroundColor: color.ink },
  filterText: { fontFamily: font.bodySemi, fontSize: 14, color: color.ink },
  filterCount: { fontFamily: font.mono, fontSize: 12.5, color: color.muted },
  listHead: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 68,
    borderTopWidth: 1,
    borderTopColor: color.line,
    backgroundColor: color.sheet,
  },
  name: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, color: color.ink },
  stock: { fontFamily: font.display, fontSize: 19, color: color.ink, fontVariant: ["tabular-nums"] },
  unit: { fontFamily: font.body, fontSize: 13, color: color.muted },
});
