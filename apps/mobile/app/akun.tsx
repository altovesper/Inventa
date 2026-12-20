import { useRouter } from "expo-router";
import { Check, RotateCcw } from "lucide-react-native";
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, SheetHeader, TenantMark, tap } from "@/components/ui";
import { useStore } from "@/data/store";
import { ROLE_LABEL, color, font, hairline, radius, type } from "@/theme";

export default function Account() {
  const { memberships, me, switchTo, online, setOnline, pending, resetDemo } = useStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const tenants = [...new Set(memberships.map((m) => m.tenantId))];

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <SheetHeader eyebrow="Akun demo" title="Ganti usaha atau pengguna" onClose={close} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: insets.bottom + 32 }}>
        {tenants.map((tenantId) => {
          const people = memberships.filter((m) => m.tenantId === tenantId);
          const t = people[0]!;
          return (
            <View key={tenantId} style={styles.group}>
              <View style={styles.groupHead}>
                <TenantMark name={t.tenantName} accent={t.accentColor} size={28} />
                <Text style={type.h3}>{t.tenantName}</Text>
              </View>
              {people.map((m) => {
                const on = m.tenantId === me.tenantId && m.userId === me.userId;
                return (
                  <Pressable
                    key={m.userId}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      tap();
                      switchTo(m);
                      close();
                    }}
                    style={({ pressed }) => [styles.person, pressed && { backgroundColor: color.paper }, on && { backgroundColor: color.tealSoft }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={type.strong}>{m.userName}</Text>
                      <Text style={type.bodySmall}>{ROLE_LABEL[m.role]}</Text>
                    </View>
                    {on ? <Check size={20} color={color.teal} strokeWidth={2.5} /> : null}
                  </Pressable>
                );
              })}
            </View>
          );
        })}
        <Text style={type.bodySmall}>
          Data tiap usaha terpisah. Saat berganti usaha, ponsel hanya memuat data usaha itu, sama seperti aturan Row-Level Security di web.
        </Text>

        <View style={styles.group}>
          <View style={styles.toggle}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={type.strong}>Simulasikan tanpa sinyal</Text>
              <Text style={type.bodySmall}>
                {online ? "Catatan langsung dikirim." : `${pending} catatan menunggu. Semuanya terkirim begitu sinyal kembali.`}
              </Text>
            </View>
            <Switch
              value={!online}
              onValueChange={(v) => setOnline(!v)}
              trackColor={{ true: color.brass, false: color.line }}
              thumbColor={color.sheet}
              accessibilityLabel="Simulasikan tanpa sinyal"
            />
          </View>
        </View>

        <Button label="Kembalikan data demo ke awal" icon={RotateCcw} variant="secondary" onPress={resetDemo} />

        <View style={styles.footer}>
          <Text style={type.bodySmall}>
            Inventa adalah proyek contoh oleh <Text style={{ fontFamily: font.bodyBold, color: color.ink }}>SCRIPTA Team</Text>. Usaha, orang, dan nomor di sini
            fiktif. Tanggal demo dikunci di 21 Des 2026.
          </Text>
          <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL("https://scripta.web.id")}>
            scripta.web.id
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: color.sheet, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.md, overflow: "hidden" },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderBottomWidth: hairline, borderBottomColor: color.line, backgroundColor: color.paper },
  person: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, minHeight: 60, borderTopWidth: 1, borderTopColor: color.lineSoft },
  toggle: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  footer: { gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: color.line },
  link: { fontFamily: font.bodySemi, fontSize: 14, color: color.teal, textDecorationLine: "underline" },
});
