import { formatNumber } from "@inventa/domain";
import type { MemoryProduct } from "@inventa/db/memory";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowDownToLine, ArrowUpFromLine, Camera, CircleAlert, X } from "lucide-react-native";
import { useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { success, tap, warn } from "@/components/haptics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { useStore } from "@/data/store";
import { color } from "@/theme";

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
    <View className="flex-1 bg-[#0B1412]">
      <View className="flex-row items-center gap-3 px-4 pb-3" style={{ paddingTop: insets.top + 8 }}>
        <View className="flex-1">
          <Text className="font-display text-[20px] leading-7 text-white">{counting ? "Pindai untuk opname" : "Pindai barcode"}</Text>
          <Text className="text-[14px] leading-5 text-white/60">{counting ? "Setiap barcode menambah 1 ke hitungan." : `Produk ${me.tenantName}`}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup pemindai"
          hitSlop={8}
          onPress={() => {
            tap();
            close();
          }}
          className="h-11 w-11 items-center justify-center rounded-full bg-white/10 active:bg-white/20"
        >
          <X size={22} color={color.white} strokeWidth={2.2} />
        </Pressable>
      </View>

      <View className="mx-4 flex-1 overflow-hidden rounded-2xl bg-[#13201D]">
        {cameraReady ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "code128", "upc_a"] }}
            onBarcodeScanned={paused ? undefined : (r) => handle(r.data)}
          />
        ) : (
          <View className="flex-1 items-center justify-center gap-2 px-8">
            <Camera size={28} color="#8FD3C8" strokeWidth={2} />
            <Text className="font-display text-center text-[18px] leading-6 text-white">
              {Platform.OS === "web" ? "Kamera hanya ada di aplikasi ponsel." : "Izinkan kamera untuk memindai."}
            </Text>
            <Text className="text-center text-[14px] leading-5 text-white/60">
              {Platform.OS === "web"
                ? "Di pratinjau ini, ketik barcode atau pilih produk contoh di bawah."
                : "Kamera hanya dipakai untuk membaca barcode. Tidak ada foto yang disimpan."}
            </Text>
            {Platform.OS !== "web" && permission && !permission.granted ? (
              <Button className="mt-3 self-stretch" label={permission.canAskAgain ? "Izinkan kamera" : "Buka pengaturan"} onPress={requestPermission} />
            ) : null}
          </View>
        )}
        <View pointerEvents="none" className="absolute bottom-[30%] left-[14%] right-[14%] top-[30%]">
          <View className="absolute left-0 top-0 h-7 w-7 rounded-tl-lg border-l-[3px] border-t-[3px] border-white" />
          <View className="absolute right-0 top-0 h-7 w-7 rounded-tr-lg border-r-[3px] border-t-[3px] border-white" />
          <View className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-lg border-b-[3px] border-l-[3px] border-white" />
          <View className="absolute bottom-0 right-0 h-7 w-7 rounded-br-lg border-b-[3px] border-r-[3px] border-white" />
        </View>
      </View>

      <View className="bg-card mt-4 rounded-t-[20px] px-4 pt-2" style={{ paddingBottom: insets.bottom + 16 }}>
        <View className="bg-input mb-3 h-1 w-9 self-center rounded-full" />
        {counting && lastCount ? (
          <View accessibilityLiveRegion="polite" className="bg-accent mb-3 flex-row items-center gap-3 rounded-xl px-4 py-3">
            <Text variant="strong" className="flex-1" numberOfLines={1}>
              {lastCount.name}
            </Text>
            <Text className="font-display text-primary text-[26px] leading-8">{formatNumber(lastCount.total)}</Text>
          </View>
        ) : null}

        {result?.kind === "found" ? (
          <View className="gap-4">
            <View className="gap-0.5">
              <Text variant="code">{result.product.sku}</Text>
              <Text variant="title">{result.product.name}</Text>
              <Text variant="muted">
                Stok {formatNumber(result.product.onHand)} {result.product.baseUnit}
                {result.product.forecast.daysLeft !== null ? ` · cukup ${formatNumber(Math.round(result.product.forecast.daysLeft * 10) / 10)} hari` : ""}
              </Text>
            </View>
            <View className="flex-row gap-2.5">
              <Button
                className="flex-1"
                icon={ArrowDownToLine}
                label="Stok masuk"
                onPress={() => router.replace({ pathname: "/mutasi/[id]", params: { id: result.product.id, arah: "masuk" } })}
              />
              <Button
                className="flex-1"
                variant="outline"
                icon={ArrowUpFromLine}
                label="Stok keluar"
                onPress={() => router.replace({ pathname: "/mutasi/[id]", params: { id: result.product.id, arah: "keluar" } })}
              />
            </View>
            <View className="flex-row justify-between">
              <Button variant="ghost" size="sm" label="Lihat kartu stok" onPress={() => router.replace({ pathname: "/produk/[id]", params: { id: result.product.id } })} />
              <Button variant="ghost" size="sm" label="Pindai lagi" onPress={() => setResult(null)} />
            </View>
          </View>
        ) : result?.kind === "unknown" ? (
          <View className="gap-3" accessibilityRole="alert">
            <View className="flex-row items-start gap-2.5">
              <CircleAlert size={20} color={color.reorder} strokeWidth={2.2} />
              <View className="flex-1 gap-1">
                <Text variant="strong" className="text-reorder">
                  Barcode {result.code} tidak dikenal.
                </Text>
                <Text variant="muted">Tidak ada produk {me.tenantName} dengan barcode ini. Pastikan kamu di usaha yang benar, atau daftarkan produknya di web.</Text>
              </View>
            </View>
            <Button variant="outline" label="Pindai lagi" onPress={() => setResult(null)} />
          </View>
        ) : (
          <View className="gap-3">
            <Input
              value={manual}
              onChangeText={setManual}
              placeholder="Ketik barcode atau SKU"
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => {
                handle(manual);
                setManual("");
              }}
              accessibilityLabel="Ketik barcode atau SKU"
              className="font-mono"
            />
            <Text variant="section" className="px-1">
              Contoh barcode di usaha ini
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
              {view.products.slice(0, 8).map((p) => (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Pindai ${p.name}`}
                  onPress={() => {
                    tap();
                    handle(p.barcode ?? p.sku);
                  }}
                  className="bg-background border-border active:bg-secondary w-40 gap-1 rounded-xl border px-3 py-2.5"
                >
                  <Text className="font-body-medium text-[14px] leading-5" numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text variant="code" className="text-[12px]">
                    {p.barcode}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
        {counting ? <Button variant="outline" className="mt-3" label="Selesai memindai" onPress={close} /> : null}
      </View>
    </View>
  );
}
