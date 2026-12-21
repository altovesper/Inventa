import { useRouter } from "expo-router";
import { type BottomTabBarProps, Tabs } from "expo-router/tabs";
import { ClipboardList, House, Package, ScanLine } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap } from "@/components/haptics";
import { SYNC_BAR_HEIGHT, SyncBar, ToastHost, useSyncState } from "@/components/kit";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { color } from "@/theme";

const ICONS = { index: House, opname: ClipboardList, produk: Package } as const;
const LABELS = { index: "Beranda", opname: "Opname", produk: "Produk" } as const;

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bottom = Math.max(insets.bottom, 8);
  const syncing = useSyncState() !== null;

  const item = (routeName: keyof typeof ICONS) => {
    const index = state.routes.findIndex((r) => r.name === routeName);
    const route = state.routes[index]!;
    const focused = state.index === index;
    const Icon = ICONS[routeName];
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={LABELS[routeName]}
        onPress={() => {
          tap();
          if (!focused) navigateToTab(route.key);
        }}
        className="flex-1 items-center justify-center gap-1 pt-1.5"
      >
        <Icon size={24} color={focused ? color.primary : color.faint} strokeWidth={focused ? 2.2 : 1.9} />
        <Text className={cn("text-[11px] leading-[14px]", focused ? "font-body-semibold text-primary" : "font-body-medium text-muted-foreground")}>
          {LABELS[routeName]}
        </Text>
      </Pressable>
    );
  };

  return (
    <>
      <ToastHost bottom={56 + bottom + 10 + (syncing ? SYNC_BAR_HEIGHT : 0)} />
      <SyncBar />
      <View className="bg-card border-border flex-row border-t" style={{ paddingBottom: bottom, height: 56 + bottom }}>
        {item("index")}
        <View className="flex-1 items-center justify-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pindai barcode"
            onPress={() => {
              tap();
              router.push("/pindai");
            }}
            className="bg-primary active:bg-[#0B564E] h-11 w-[60px] items-center justify-center rounded-md"
          >
            <ScanLine size={24} color={color.white} strokeWidth={2.2} />
          </Pressable>
        </View>
        {item("opname")}
        {item("produk")}
      </View>
    </>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <>
      <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.background } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="opname" />
      <Tabs.Screen name="produk" />
      </Tabs>
      {/* Keeps scrolled content from running under the status bar. */}
      <View pointerEvents="none" className="bg-background absolute left-0 right-0 top-0" style={{ height: insets.top }} />
    </>
  );
}
