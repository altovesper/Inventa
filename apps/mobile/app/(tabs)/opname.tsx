import { formatDate } from "@inventa/domain";
import type { MemoryProduct } from "@inventa/db/memory";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CircleCheck, Minus, Plus, ScanLine, Send } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { success, tap } from "@/components/haptics";
import { Notice, ScreenHeader, SyncStatus } from "@/components/kit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";
import { type CountEvent, demoNow, localId } from "@/data/events";
import { useStore } from "@/data/store";
import { cn } from "@/lib/utils";
import { color } from "@/theme";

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
    <View className="flex-1">
      <FlatList
        ref={listRef}
        data={products}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        onScrollToIndexFailed={() => {}}
        contentContainerStyle={{ paddingBottom: counted > 0 ? 150 : 32 }}
        ListHeaderComponent={
          <>
            <ScreenHeader title="Opname" right={<SyncStatus />}>
              <Text variant="muted" className="mt-0.5">
                Hitung buta: angka sistem disembunyikan supaya hitungan jujur. Tetap tersimpan walau tanpa sinyal.
              </Text>
            </ScreenHeader>
            <View className="gap-3 px-4 pb-4 pt-1">
              {lastSubmitted && counted === 0 ? (
                <Notice tone="ok" title={`${lastSubmitted.lines.length} hitungan ${online ? "terkirim" : "menunggu sinyal"}.`}>
                  <Text className="text-[15px] leading-[22px]">
                    Manajer meninjau selisihnya di web, lalu menyetujui satu mutasi koreksi. Stok baru berubah setelah disetujui.
                  </Text>
                  <Text variant="small" className="mt-1">
                    Dikirim {formatDate(lastSubmitted.at.slice(0, 10))}
                  </Text>
                </Notice>
              ) : null}
              <View className="bg-card border-border gap-2.5 rounded-xl border px-4 py-3.5">
                <View className="flex-row items-baseline justify-between">
                  <Text variant="strong">
                    {counted} dari {products.length} produk dihitung
                  </Text>
                  <Text variant="small">{Math.round((counted / Math.max(1, products.length)) * 100)}%</Text>
                </View>
                <Progress value={(counted / Math.max(1, products.length)) * 100} />
              </View>
              <Button
                variant="outline"
                icon={ScanLine}
                label="Pindai untuk menghitung"
                onPress={() => router.push({ pathname: "/pindai", params: { mode: "opname" } })}
              />
              <Text variant="small" className="px-1">
                Setiap pindai menambah 1. Ketik angkanya untuk barang yang banyak.
              </Text>
            </View>
          </>
        }
        renderItem={({ item, index }) => (
          <View className="px-4">
            <CountRow
              product={item}
              first={index === 0}
              last={index === products.length - 1}
              flagged={flagged.has(item.id)}
              focused={item.id === fokus}
              value={counts[item.id]}
              onChange={(v) => setCount(item.id, v)}
            />
          </View>
        )}
      />

      {counted > 0 ? (
        <View className="bg-card border-border absolute bottom-0 left-0 right-0 border-t px-4 pt-3">
          <Button icon={Send} label={`Kirim hasil hitung · ${counted} produk`} onPress={submit} />
          <Pressable accessibilityRole="button" onPress={clearCounts} className="items-center py-2.5">
            <Text className="font-body-semibold text-destructive text-[15px]">Mulai ulang hitungan</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function CountRow({
  product,
  first,
  last,
  flagged,
  focused,
  value,
  onChange,
}: {
  product: MemoryProduct;
  first: boolean;
  last: boolean;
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
  const done = value !== undefined;
  return (
    <View
      className={cn(
        "bg-card border-border min-h-[72px] flex-row items-center gap-3 border-x px-4 py-3",
        first && "rounded-t-xl border-t",
        last && "rounded-b-xl border-b",
        focused && "bg-recount-soft",
      )}
    >
      {!first ? <View className="bg-hairline absolute left-4 right-0 top-0 h-px" /> : null}
      <View className="flex-1 gap-1">
        {flagged ? <Badge variant="recount" label="Selisih berulang" /> : null}
        <View className="flex-row items-center gap-1.5">
          {done ? <CircleCheck size={16} color={color.primary} strokeWidth={2.4} /> : null}
          <Text variant="strong" numberOfLines={2} className="shrink">
            {product.name}
          </Text>
        </View>
        <Text variant="code">
          {product.sku} · {product.baseUnit}
        </Text>
      </View>
      <View className="h-11 flex-row items-center gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kurangi hitungan ${product.name}`}
          onPress={() => step(-1)}
          disabled={!value}
          className={cn("bg-secondary active:bg-input h-11 w-11 items-center justify-center rounded-lg", !value && "opacity-40")}
        >
          <Minus size={19} color={color.ink} strokeWidth={2.4} />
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
          className={cn("font-display text-foreground h-11 w-14 rounded-lg border text-center text-xl web:outline-none", done ? "border-primary/40 bg-accent" : "border-input bg-card")}
          style={{ padding: 0 }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tambah hitungan ${product.name}`}
          onPress={() => step(1)}
          className="bg-primary active:bg-[#0B564E] h-11 w-11 items-center justify-center rounded-lg"
        >
          <Plus size={19} color={color.white} strokeWidth={2.4} />
        </Pressable>
      </View>
    </View>
  );
}
