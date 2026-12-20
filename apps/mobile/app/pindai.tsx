import { formatNumber } from "@inventa/domain";
import type { MemoryProduct } from "@inventa/db/memory";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowDownToLine, ArrowUpFromLine, Camera, X } from "lucide-react-native";
import { useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, success, tap, warn } from "@/components/ui";
import { useStore } from "@/data/store";
import { color, font, hairline, radius, type } from "@/theme";

type Result = { kind: "found"; product: MemoryProduct } | { kind: "unknown"; code: string } | null;

export default function Scanner() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const counting = mode === "opname";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { view, me, counts, setCount } = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [result, setResult] = useState<Result>(null);
  const [manual, setManual] = useState("");
  const [lastCount, setLastCount] = useState<{ name: string; total: number } | null>(null);
  const cooldown = useRef<{ code: string; at: number } | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const handle = (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    // The camera fires many times a second for the same code.
    const now = Date.now();
    if (cooldown.current && cooldown.current.code === code && now - cooldown.current.at < 1500) return;
    cooldown.current = { code, at: now };

    const product = view.products.find((p) => p.barcode === code || p.sku.toLowerCase() === code.toLowerCase());
    if (!product) {
      warn();
      setResult({ kind: "unknown", code });
      return;
    }
    success();
    if (counting) {
      const total = (counts[product.id] ?? 0) + 1;
      setCount(product.id, total);
      setLastCount({ name: product.name, total });
      return;
    }
    setResult({ kind: "found", product });
  };

  const paused = result !== null && !counting;
  const cameraReady = permission?.granted && Platform.OS !== "web";

  return (
    <View style={{ flex: 1, backgroundColor: color.pineDeep }}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.mode}>{counting ? "Pindai · Opname" : "Pindai barcode"}</Text>
          <Text style={styles.hint}>{counting ? "Setiap barcode menambah 1 ke hitungan." : `Produk ${me.tenantName}`}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup pemindai" onPress={close} style={styles.close} hitSlop={8}>
          <X size={24} color={color.sheet} strokeWidth={2.25} />
        </Pressable>
      </View>

      <View style={styles.viewport}>
        {cameraReady ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "code128", "upc_a"] }}
            onBarcodeScanned={paused ? undefined : (r) => handle(r.data)}
          />
        ) : (
          <View style={styles.noCamera}>
            <Camera size={30} color={color.brass} />
            <Text style={styles.noCameraTitle}>{Platform.OS === "web" ? "Kamera hanya di aplikasi ponsel." : "Izinkan kamera untuk memindai."}</Text>
            <Text style={styles.noCameraBody}>
              {Platform.OS === "web"
                ? "Di pratinjau ini, ketik barcode atau pilih produk contoh di bawah."
                : "Kamera hanya dipakai untuk membaca barcode. Tidak ada foto yang disimpan."}
            </Text>
            {Platform.OS !== "web" && permission && !permission.granted ? (
              <Button label={permission.canAskAgain ? "Izinkan kamera" : "Buka pengaturan"} onPress={requestPermission} style={{ marginTop: 14, alignSelf: "stretch" }} />
            ) : null}
          </View>
        )}
        <View pointerEvents="none" style={styles.frame}>
          {(["tl", "tr", "bl", "br"] as const).map((c) => (
            <View key={c} style={[styles.corner, styles[c]]} />
          ))}
        </View>
      </View>

      <View style={[styles.panel, { paddingBottom: insets.bottom + 16 }]}>
        {counting && lastCount ? (
          <View style={styles.countFlash} accessibilityLiveRegion="polite">
            <Text style={[type.strong, { flex: 1 }]} numberOfLines={1}>
              {lastCount.name}
            </Text>
            <Text style={styles.countTotal}>{formatNumber(lastCount.total)}</Text>
          </View>
        ) : null}

        {result?.kind === "found" ? (
          <View style={{ gap: 12 }}>
            <View>
              <Text style={type.mono}>{result.product.sku}</Text>
              <Text style={type.h2}>{result.product.name}</Text>
              <Text style={type.bodySmall}>
                Stok {formatNumber(result.product.onHand)} {result.product.baseUnit}
                {result.product.forecast.daysLeft !== null ? ` · cukup ${formatNumber(Math.round(result.product.forecast.daysLeft * 10) / 10)} hari` : ""}
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button
                label="Masuk"
                icon={ArrowDownToLine}
                style={{ flex: 1 }}
                onPress={() => router.replace({ pathname: "/mutasi/[id]", params: { id: result.product.id, arah: "masuk" } })}
              />
              <Button
                label="Keluar"
                icon={ArrowUpFromLine}
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => router.replace({ pathname: "/mutasi/[id]", params: { id: result.product.id, arah: "keluar" } })}
              />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Button label="Lihat kartu stok" variant="quiet" onPress={() => router.replace({ pathname: "/produk/[id]", params: { id: result.product.id } })} />
              <Button label="Pindai lagi" variant="quiet" onPress={() => setResult(null)} />
            </View>
          </View>
        ) : result?.kind === "unknown" ? (
          <View style={{ gap: 8 }} accessibilityRole="alert">
            <Text style={[type.strong, { color: color.rust }]}>Barcode {result.code} tidak dikenal.</Text>
            <Text style={type.bodySmall}>
              Tidak ada produk {me.tenantName} dengan barcode ini. Pastikan kamu di usaha yang benar, atau daftarkan produknya di web.
            </Text>
            <Button label="Pindai lagi" variant="secondary" onPress={() => setResult(null)} />
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={styles.manual}>
              <TextInput
                value={manual}
                onChangeText={setManual}
                placeholder="Ketik barcode atau SKU"
                placeholderTextColor={color.faint}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => {
                  handle(manual);
                  setManual("");
                }}
                accessibilityLabel="Ketik barcode atau SKU"
                style={styles.manualInput}
              />
            </View>
            <Text style={type.label}>Contoh barcode di usaha ini</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {view.products.slice(0, 8).map((p) => (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Pindai ${p.name}`}
                  onPress={() => {
                    tap();
                    handle(p.barcode ?? p.sku);
                  }}
                  style={({ pressed }) => [styles.sample, pressed && { backgroundColor: color.paper }]}
                >
                  <Text style={[type.bodySmall, { color: color.ink }]} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={[type.mono, { fontSize: 11.5 }]}>{p.barcode}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
        {counting ? <Button label="Selesai memindai" variant="secondary" onPress={close} style={{ marginTop: 12 }} /> : null}
      </View>
    </View>
  );
}

const CORNER = 30;
const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  mode: { fontFamily: font.display, fontSize: 22, color: color.sheet },
  hint: { fontFamily: font.body, fontSize: 14, color: "#FFFDF8B3" },
  close: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.sm, borderWidth: hairline, borderColor: "#FFFFFF40" },
  viewport: { flex: 1, marginHorizontal: 16, borderRadius: radius.md, overflow: "hidden", backgroundColor: "#061E1B" },
  noCamera: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 8 },
  noCameraTitle: { fontFamily: font.display, fontSize: 20, color: color.sheet, textAlign: "center" },
  noCameraBody: { fontFamily: font.body, fontSize: 14.5, lineHeight: 21, color: "#FFFDF8B3", textAlign: "center" },
  frame: { position: "absolute", left: "12%", right: "12%", top: "30%", bottom: "30%" },
  corner: { position: "absolute", width: CORNER, height: CORNER, borderColor: color.brass },
  tl: { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4 },
  tr: { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4 },
  bl: { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4 },
  br: { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4 },
  panel: { backgroundColor: color.paper, marginTop: 16, paddingHorizontal: 16, paddingTop: 16, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  manual: { height: 52, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.sm, backgroundColor: color.sheet, paddingHorizontal: 12, justifyContent: "center" },
  manualInput: { fontFamily: font.mono, fontSize: 16, color: color.ink, height: 52 },
  sample: { width: 168, padding: 10, gap: 4, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.sm, backgroundColor: color.sheet },
  countFlash: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, marginBottom: 12, borderRadius: radius.sm, backgroundColor: color.tealSoft },
  countTotal: { fontFamily: font.display, fontSize: 28, color: color.teal, fontVariant: ["tabular-nums"] },
});
