import { formatNumber } from "@inventa/domain";
import type { MemoryProduct } from "@inventa/db/memory";
import { useRouter } from "expo-router";
import { Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { tap } from "@/components/haptics";
import { DaysMeter, EmptyState, ScreenHeader, Segmented, SyncStatus } from "@/components/kit";
import { Text } from "@/components/ui/text";
import { useStore } from "@/data/store";
import { cn } from "@/lib/utils";
import { color } from "@/theme";

type Filter = "all" | "low" | "ordered";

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
    <View className="flex-1">
      <ScreenHeader title="Produk" right={<SyncStatus />}>
        <View className="bg-secondary mt-3 h-11 flex-row items-center gap-2 rounded-[10px] px-3">
          <Search size={18} color={color.muted} strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Cari nama, SKU, atau barcode"
            placeholderTextColor={color.faint}
            accessibilityLabel="Cari produk"
            autoCorrect={false}
            returnKeyType="search"
            className="font-body text-foreground h-11 flex-1 text-base web:outline-none"
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" hitSlop={10} onPress={() => setQuery("")}>
              <X size={18} color={color.muted} />
            </Pressable>
          ) : null}
        </View>
        <View className="mt-3">
          <Segmented
            label="Saring produk"
            value={filter}
            onChange={setFilter}
            options={[
              { key: "all", label: `Semua ${counts.all}` },
              { key: "low", label: `Hampir habis ${counts.low}` },
              { key: "ordered", label: `Dipesan ${counts.ordered}` },
            ]}
          />
        </View>
      </ScreenHeader>

      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
        ListHeaderComponent={
          <View className="flex-row justify-between px-1 pb-2 pt-1">
            <Text variant="section">Urut sisa hari</Text>
            <Text variant="section">Stok · cukup untuk</Text>
          </View>
        }
        ListEmptyComponent={
          <View className="bg-card border-border rounded-xl border">
            <EmptyState
              title={query ? `Tidak ada "${query}".` : "Tidak ada produk di sini."}
              body={query ? "Periksa ejaan, atau cari dengan SKU atau barcode." : "Coba saringan lain."}
            />
          </View>
        }
        renderItem={({ item: p, index }) => {
          const first = index === 0;
          const last = index === list.length - 1;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, stok ${formatNumber(p.onHand)} ${p.baseUnit}`}
              onPress={() => {
                tap();
                router.push({ pathname: "/produk/[id]", params: { id: p.id } });
              }}
              className={cn(
                "bg-card border-border active:bg-secondary min-h-[68px] flex-row items-center gap-3 border-x px-4 py-3",
                first && "rounded-t-xl border-t",
                last && "rounded-b-xl border-b",
              )}
            >
              {!first ? <View className="bg-hairline absolute left-4 right-0 top-0 h-px" /> : null}
              <View className="flex-1 gap-0.5">
                <Text variant="strong" numberOfLines={2}>
                  {p.name}
                </Text>
                <Text variant="code" numberOfLines={1}>
                  {p.sku}
                  {p.onOrder > 0 ? <Text className="font-body-medium text-primary text-[13px]">{`  ·  dipesan ${formatNumber(p.onOrder)} ${p.baseUnit}`}</Text> : null}
                </Text>
              </View>
              <View className="items-end gap-1.5">
                <Text className="font-display text-[17px] leading-[22px]">
                  {formatNumber(p.onHand)} <Text variant="small">{p.baseUnit}</Text>
                </Text>
                <DaysMeter days={p.forecast.daysLeft} leadTime={p.leadTimeDays} />
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
