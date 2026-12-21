import { daysBetween, formatDate, formatNumber, formatRupiah } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft } from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap } from "@/components/haptics";
import { EmptyState, Group, Row, Section } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { stockCard } from "@/data/selectors";
import { useStore } from "@/data/store";
import { cn } from "@/lib/utils";
import { color } from "@/theme";

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { view, rows, today, me } = useStore();
  const product = view.products.find((p) => p.id === id);
  const card = useMemo(() => (product ? stockCard(rows, product.id) : []), [rows, product]);
  const batches = useMemo(
    () => (product ? view.batches.filter((b) => b.productId === product.id).sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)) : []),
    [view.batches, product],
  );
  const back = () => (router.canGoBack() ? router.back() : router.replace("/produk"));

  const backLink = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Kembali ke Produk"
      hitSlop={8}
      onPress={() => {
        tap();
        back();
      }}
      className="-ml-2 h-11 flex-row items-center self-start pr-2"
    >
      <ChevronLeft size={24} color={color.primary} strokeWidth={2.2} />
      <Text className="font-body-medium text-primary text-[16px]">Produk</Text>
    </Pressable>
  );

  if (!product) {
    return (
      <View className="bg-background flex-1 px-4" style={{ paddingTop: insets.top + 4 }}>
        {backLink}
        <EmptyState title="Produk tidak ditemukan." body={`Produk ini tidak ada di ${me.tenantName}. Mungkin kamu baru berganti usaha.`} />
      </View>
    );
  }

  const f = product.forecast;
  const late = f.reorderBy !== null && f.reorderBy <= today && product.onOrder === 0;
  const stats: { label: string; value: string; tone?: string }[] = [
    { label: "Stok", value: `${formatNumber(product.onHand)} ${product.baseUnit}` },
    { label: "Cukup untuk", value: f.daysLeft === null ? "Tidak bergerak" : `${formatNumber(Math.round(f.daysLeft * 10) / 10)} hari` },
    { label: "Pesan paling lambat", value: f.reorderBy ? formatDate(f.reorderBy) : "–", tone: late ? color.reorder : undefined },
    { label: "Nilai stok", value: formatRupiah(product.stockValue) },
  ];

  return (
    <ScrollView className="bg-background flex-1" contentContainerClassName="gap-7 px-4 pb-12" contentContainerStyle={{ paddingTop: insets.top + 4 }}>
      <View>
        {backLink}
        <Text variant="code" className="mt-2">
          {product.sku} · {product.categoryName}
        </Text>
        <Text variant="largeTitle" className="mt-1" accessibilityRole="header">
          {product.name}
        </Text>
      </View>

      <View className="gap-3">
        <Card className="flex-row flex-wrap">
          {stats.map((s, i) => (
            <View key={s.label} className={cn("w-1/2 gap-0.5 px-4 py-3.5", i % 2 === 0 && "border-border border-r", i < 2 && "border-border border-b")}>
              <Text variant="small">{s.label}</Text>
              <Text className="font-display text-[19px] leading-6" style={s.tone ? { color: s.tone } : undefined}>
                {s.value}
              </Text>
            </View>
          ))}
        </Card>
        {product.onOrder > 0 ? (
          <Text variant="small" className="text-primary px-1">
            {formatNumber(product.onOrder)} {product.baseUnit} sedang dalam pesanan ke {product.supplierName}.
          </Text>
        ) : null}
        <View className="flex-row gap-2.5">
          <Button
            className="flex-1"
            icon={ArrowDownToLine}
            label="Stok masuk"
            onPress={() => router.push({ pathname: "/mutasi/[id]", params: { id: product.id, arah: "masuk" } })}
          />
          <Button
            className="flex-1"
            variant="outline"
            icon={ArrowUpFromLine}
            label="Stok keluar"
            onPress={() => router.push({ pathname: "/mutasi/[id]", params: { id: product.id, arah: "keluar" } })}
          />
        </View>
      </View>

      {product.trackExpiry ? (
        <Section title="Batch di rak" aside="urut kedaluwarsa">
          <Group>
            {batches.length === 0 ? (
              <EmptyState title="Tidak ada batch." body="Stok produk ini sedang kosong." />
            ) : (
              batches.map((b, i) => {
                const d = daysBetween(today, b.expiresOn);
                return (
                  <Row key={b.batchId} first={i === 0}>
                    <View className="flex-1 gap-0.5">
                      <Text variant="code" className="text-foreground">
                        {b.batchNo}
                      </Text>
                      <Text variant="small">Kedaluwarsa {formatDate(b.expiresOn)}</Text>
                    </View>
                    {d < 0 ? (
                      <Text className="font-body-semibold text-reorder text-[13px]">Lewat tanggal</Text>
                    ) : d <= 7 ? (
                      <Text className="font-body-semibold text-expiry text-[13px]">{d} hari lagi</Text>
                    ) : null}
                    <Text className="font-display min-w-[52px] text-right text-[17px]">
                      {formatNumber(b.qty)} <Text variant="small">{product.baseUnit}</Text>
                    </Text>
                  </Row>
                );
              })
            )}
          </Group>
          <Text variant="small" className="px-1">
            Barang keluar selalu diambil dari batch paling atas.
          </Text>
        </Section>
      ) : null}

      <Section title="Kartu stok" aside={`${card.length} mutasi terakhir`}>
        <Group>
          <View className="bg-secondary/60 border-border flex-row items-center gap-2 border-b px-4 py-2">
            <Text variant="small" className="flex-1">
              Mutasi
            </Text>
            <Text variant="small" className="w-16 text-right">
              Jumlah
            </Text>
            <Text variant="small" className="w-16 text-right">
              Saldo
            </Text>
          </View>
          {card.map((r, i) => (
            <View key={r.id} className={cn("flex-row items-center gap-2 px-4 py-2.5", r.local && "bg-accent")}>
              {i > 0 ? <View className="bg-hairline absolute left-4 right-0 top-0 h-px" /> : null}
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] leading-5" numberOfLines={1}>
                  {r.label}
                </Text>
                <Text variant="small" numberOfLines={1}>
                  {formatDate(r.date)}
                  {r.local ? " · dari ponsel ini" : ""}
                </Text>
              </View>
              <Text className={cn("font-body-medium w-16 text-right text-[15px]", r.delta > 0 ? "text-primary" : "text-muted-foreground")}>
                {r.delta > 0 ? "+" : ""}
                {formatNumber(r.delta)}
              </Text>
              <Text className="font-display w-16 text-right text-[16px]">{formatNumber(r.balance)}</Text>
            </View>
          ))}
        </Group>
        <Text variant="small" className="px-1">
          Stok tidak pernah diketik langsung. Setiap baris adalah mutasi; saldo dihitung dari semuanya.
        </Text>
      </Section>
    </ScrollView>
  );
}
