import { HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_600SemiBold, HankenGrotesk_700Bold } from "@expo-google-fonts/hanken-grotesk";
import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from "@expo-google-fonts/ibm-plex-mono";
import { IBMPlexSansCondensed_600SemiBold, IBMPlexSansCondensed_700Bold } from "@expo-google-fonts/ibm-plex-sans-condensed";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StoreProvider } from "@/data/store";
import { color } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Booting() {
  return (
    <View style={{ flex: 1, backgroundColor: color.pine, alignItems: "center", justifyContent: "center", gap: 14 }}>
      <ActivityIndicator color={color.brass} />
      <Text style={{ color: color.sheet, fontSize: 15 }}>Menyiapkan data contoh…</Text>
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
    IBMPlexSansCondensed_600SemiBold,
    IBMPlexSansCondensed_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  // Without the fonts the app still works in the system face.
  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <StoreProvider fallback={<Booting />}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="pindai" options={{ presentation: "fullScreenModal", animation: "fade" }} />
            <Stack.Screen name="tugas/[key]" options={{ presentation: "modal" }} />
            <Stack.Screen name="akun" options={{ presentation: "modal" }} />
            <Stack.Screen name="pesanan/[id]" options={{ presentation: "modal" }} />
            <Stack.Screen name="mutasi/[id]" options={{ presentation: "modal" }} />
          </Stack>
        </StoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
