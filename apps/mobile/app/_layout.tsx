import "../global.css";
import { HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_600SemiBold, HankenGrotesk_700Bold } from "@expo-google-fonts/hanken-grotesk";
import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from "@expo-google-fonts/ibm-plex-mono";
import { IBMPlexSans_600SemiBold, IBMPlexSans_700Bold } from "@expo-google-fonts/ibm-plex-sans";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { InventaMark } from "@/components/kit";
import { Text } from "@/components/ui/text";
import { StoreProvider } from "@/data/store";
import { color } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * On the web build the app is shown at phone width, centred, so a desktop
 * browser does not stretch rows and the tab bar across the whole screen.
 */
function PhoneFrame({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== "web") return <>{children}</>;
  return (
    <View className="bg-secondary flex-1 items-center">
      <View className="bg-background border-border w-full max-w-[430px] flex-1 overflow-hidden border-x">{children}</View>
    </View>
  );
}

function Booting() {
  return (
    <View className="bg-background flex-1 items-center justify-center gap-5">
      <InventaMark size={56} />
      <ActivityIndicator color={color.primary} />
      <Text variant="muted">Menyiapkan data contoh…</Text>
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  // Without the fonts the app still works in the system face.
  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PhoneFrame>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <StoreProvider fallback={<Booting />}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.background } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="pindai" options={{ presentation: "fullScreenModal", animation: "fade" }} />
              <Stack.Screen name="tugas/[key]" options={{ presentation: "modal" }} />
              <Stack.Screen name="akun" options={{ presentation: "modal" }} />
              <Stack.Screen name="pesanan/[id]" options={{ presentation: "modal" }} />
              <Stack.Screen name="mutasi/[id]" options={{ presentation: "modal" }} />
            </Stack>
          </StoreProvider>
        </SafeAreaProvider>
      </PhoneFrame>
    </GestureHandlerRootView>
  );
}
