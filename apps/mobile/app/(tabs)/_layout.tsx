import { useRouter } from "expo-router";
import { type BottomTabBarProps, Tabs } from "expo-router/tabs";
import { ClipboardList, House, Package, ScanLine } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ToastHost, tap } from "@/components/ui";
import { color, font, hairline } from "@/theme";

const ICONS = { index: House, opname: ClipboardList, produk: Package } as const;
const LABELS = { index: "Beranda", opname: "Opname", produk: "Produk" } as const;

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const routes = state.routes.filter((r) => r.name in ICONS);
  const item = (routeName: string) => {
    const index = state.routes.findIndex((r) => r.name === routeName);
    const route = state.routes[index]!;
    const focused = state.index === index;
    const Icon = ICONS[routeName as keyof typeof ICONS];
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={() => {
          tap();
          if (!focused) navigateToTab(route.key);
        }}
        style={styles.item}
      >
        <View style={[styles.iconBox, focused && styles.iconBoxOn]}>
          <Icon size={22} color={focused ? color.teal : color.muted} strokeWidth={focused ? 2.4 : 2} />
        </View>
        <Text style={[styles.label, focused && { color: color.ink, fontFamily: font.bodyBold }]}>{LABELS[routeName as keyof typeof LABELS]}</Text>
      </Pressable>
    );
  };
  const barHeight = 64 + Math.max(insets.bottom, 8);
  return (
    <>
      <ToastHost bottom={barHeight + 10} />
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {item("index")}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pindai barcode"
          onPress={() => {
            tap();
            router.push("/pindai");
          }}
          style={styles.item}
        >
          <View style={styles.scan}>
            <ScanLine size={26} color={color.sheet} strokeWidth={2.25} />
          </View>
          <Text style={[styles.label, { color: color.ink, fontFamily: font.bodyBold }]}>Pindai</Text>
        </Pressable>
        {routes.filter((r) => r.name !== "index").map((r) => item(r.name))}
      </View>
    </>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="opname" />
      <Tabs.Screen name="produk" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: color.sheet, borderTopWidth: hairline, borderTopColor: color.ink, paddingTop: 6 },
  item: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 3, minHeight: 56 },
  iconBox: { width: 52, height: 30, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  iconBoxOn: { backgroundColor: color.tealSoft },
  label: { fontFamily: font.bodyMedium, fontSize: 12.5, color: color.muted },
  scan: { width: 58, height: 42, borderRadius: 6, backgroundColor: color.pine, alignItems: "center", justifyContent: "center", borderBottomWidth: 3, borderBottomColor: color.brass },
});
