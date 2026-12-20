import { daysBetween, formatDate, formatNumber, formatRupiah } from "@inventa/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft } from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, EmptyState, Eyebrow, PineHeader, Stamp, tap } from "@/components/ui";
import { stockCard } from "@/data/selectors";
import { useStore } from "@/data/store";
import { color, font, hairline, radius, type } from "@/theme";

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { view, rows, today, me } = useStore();
  const product = view.products.find((p) => p.id === id);
  const card = useMemo(() => (product ? stockCard(rows, product.id) : []), [rows, product]);
  const batches = useMemo(
    () => (product ? view.batches.filter((b) => b.productId === product.id).sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)) : []),
    [view.batches, product],
  );
  const back = () => (router.canGoBack() ? router.back() : router.replace("/produk"));

  if (!product) {
    return (
      <View style={{ flex: 1, backgroundColor: color.paper }}>
        <PineHeader>
          <BackLink onPress={back} />
        </PineHeader>
        <EmptyState title="Produk tidak ditemukan." body={`Produk ini tidak ada di ${me.tenantName}. Mungkin kamu baru berganti usaha.`} />
      </View>
    );
  }

  const f = product.forecast;
  const stats: [string, string, boolean][] = [
    ["Stok", `${formatNumber(product.onHand)} ${product.baseUnit}`, true],
    ["Cukup untuk", f.daysLeft === null ? "Tidak bergerak" : `${formatNumber(Math.round(f.daysLeft * 10) / 10)} hari`, false],
    ["Pesan paling lambat", f.reorderBy ? formatDate(f.reorderBy) : "–", false],
    ["Nilai stok", formatRupiah(product.stockValue), false],
  ];
  const late = f.reorderBy !== null && f.reorderBy <= today && product.onOrder === 0;

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <PineHeader>
        <BackLink onPress={back} />
        <Text style={styles.sku}>
          {product.sku} · {product.categoryName}
        </Text>
        <Text style={styles.name} accessibilityRole="header">
          {product.name}
        </Text>
      </PineHeader>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 48 }}>
        <View style={styles.stats}>
          {stats.map(([label, value, strong], i) => (
            <View key={label} style={[styles.stat, i % 2 === 0 && styles.statLeft, i < 2 && styles.statTop, strong && { backgroundColor: color.ochreSoft }]}>
              <Text style={type.label}>{label}</Text>
              <Text style={[styles.statValue, label === "Pesan paling lambat" && late && { color: color.rust }]}>{value}</Text>
            </View>
          ))}
        </View>
        {product.onOrder > 0 ? (
          <Text style={[type.bodySmall, { color: color.teal }]}>
            {formatNumber(product.onOrder)} {product.baseUnit} sedang dalam pesanan ke {product.supplierName}.
          </Text>
        ) : null}

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            label="Stok masuk"
            icon={ArrowDownToLine}
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: "/mutasi/[id]", params: { id: product.id, arah: "masuk" } })}
          />
          <Button
            label="Stok keluar"
            icon={ArrowUpFromLine}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: "/mutasi/[id]", params: { id: product.id, arah: "keluar" } })}
          />
        </View>

        {product.trackExpiry ? (
          <View style={{ gap: 8 }}>
            <Text style={type.h3}>Batch di rak</Text>
            <Text style={type.bodySmall}>Urut kedaluwarsa. Barang keluar selalu diambil dari batch paling atas.</Text>
            <Card>
              {batches.length === 0 ? (
                <EmptyState title="Tidak ada batch." body="Stok produk ini sedang kosong." />
              ) : (
                batches.map((b, i) => {
                  const d = daysBetween(today, b.expiresOn);
                  const tone = d < 0 ? ["Lewat", color.rust, color.rustSoft] : d <= 7 ? [`${d} hari lagi`, color.ochre, color.ochreSoft] : null;
                  return (
                    <View key={b.batchId} style={[styles.batch, i > 0 && { borderTopWidth: 1, borderTopColor: color.lineSoft }]}>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={[type.mono, { color: color.ink, fontSize: 14 }]}>{b.batchNo}</Text>
                        <Text style={type.bodySmall}>Kedaluwarsa {formatDate(b.expiresOn)}</Text>
                      </View>
                      {tone ? <Stamp label={tone[0]!} fg={tone[1]!} bg={tone[2]!} /> : null}
                      <Text style={styles.batchQty}>
                        {formatNumber(b.qty)} <Text style={styles.unit}>{product.baseUnit}</Text>
                      </Text>
                    </View>
                  );
                })
              )}
            </Card>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <Text style={type.h3}>Kartu stok</Text>
            <Eyebrow tone={color.muted}>{card.length} mutasi terakhir</Eyebrow>
          </View>
          <Text style={type.bodySmall}>Stok tidak pernah diketik langsung. Setiap baris adalah mutasi; saldo dihitung dari semuanya.</Text>
          <Card>
            <View style={styles.cardHead}>
              <Text style={[type.label, { flex: 1 }]}>Mutasi</Text>
              <Text style={[type.label, { width: 64, textAlign: "right" }]}>Jumlah</Text>
              <Text style={[type.label, { width: 64, textAlign: "right" }]}>Saldo</Text>
            </View>
            {card.map((r, i) => (
              <View key={r.id} style={[styles.cardRow, i > 0 && { borderTopWidth: 1, borderTopColor: color.lineSoft }, r.local && { backgroundColor: color.tealSoft }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={type.body} numberOfLines={1}>
                    {r.label}
                  </Text>
                  <Text style={[type.mono, { fontSize: 12 }]} numberOfLines={1}>
                    {formatDate(r.date)}
                    {r.local ? " · dari ponsel ini" : ""}
                  </Text>
                </View>
                <Text style={[styles.delta, r.delta > 0 && { color: color.teal }]}>
                  {r.delta > 0 ? "+" : ""}
                  {formatNumber(r.delta)}
                </Text>
                <Text style={styles.balance}>{formatNumber(r.balance)}</Text>
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

function BackLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Kembali"
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={8}
      style={styles.back}
    >
      <ChevronLeft size={20} color={color.sheet} strokeWidth={2.5} />
      <Text style={styles.backText}>Produk</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: "row", alignItems: "center", gap: 2, height: 40, alignSelf: "flex-start", marginLeft: -4 },
  backText: { fontFamily: font.bodySemi, fontSize: 15, color: color.sheet },
  sku: { fontFamily: font.monoMedium, fontSize: 12, letterSpacing: 0.6, color: color.brass, marginTop: 4 },
  name: { fontFamily: font.display, fontSize: 26, lineHeight: 30, color: color.sheet, marginTop: 4 },
  stats: { flexDirection: "row", flexWrap: "wrap", backgroundColor: color.sheet, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.md, overflow: "hidden" },
  stat: { width: "50%", padding: 12, gap: 4 },
  statLeft: { borderRightWidth: 1, borderRightColor: color.line },
  statTop: { borderBottomWidth: 1, borderBottomColor: color.line },
  statValue: { fontFamily: font.display, fontSize: 21, color: color.ink, fontVariant: ["tabular-nums"] },
  batch: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  batchQty: { fontFamily: font.display, fontSize: 18, color: color.ink, minWidth: 56, textAlign: "right", fontVariant: ["tabular-nums"] },
  unit: { fontFamily: font.body, fontSize: 13, color: color.muted },
  cardHead: { flexDirection: "row", gap: 8, paddingHorizontal: 14, height: 38, alignItems: "center", backgroundColor: color.tealSoft, borderBottomWidth: hairline, borderBottomColor: color.ink },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  delta: { width: 64, textAlign: "right", fontFamily: font.mono, fontSize: 14, color: color.ink, fontVariant: ["tabular-nums"] },
  balance: { width: 64, textAlign: "right", fontFamily: font.display, fontSize: 17, color: color.ink, fontVariant: ["tabular-nums"] },
});
