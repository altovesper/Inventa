import { useRouter } from "expo-router";
import { Check, RotateCcw } from "lucide-react-native";
import { Linking, ScrollView, Switch, View } from "react-native";
import { Group, InventaMark, Row, Section, SheetHeader, TenantMark } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useStore } from "@/data/store";
import { ROLE_LABEL, color } from "@/theme";

export default function Account() {
  const { memberships, me, switchTo, online, setOnline, pending, resetDemo } = useStore();
  const router = useRouter();
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const tenants = [...new Set(memberships.map((m) => m.tenantId))];

  return (
    <View className="bg-background flex-1">
      <SheetHeader kicker="Akun demo" title="Ganti usaha atau pengguna" onClose={close} />
      <ScrollView contentContainerClassName="gap-7 p-4 pb-10">
        {tenants.map((tenantId) => {
          const people = memberships.filter((m) => m.tenantId === tenantId);
          const t = people[0]!;
          return (
            <View key={tenantId} className="gap-2">
              <View className="flex-row items-center gap-2.5 px-1">
                <TenantMark type={t.businessType} accent={t.accentColor} size={28} />
                <Text variant="heading" accessibilityRole="header">
                  {t.tenantName}
                </Text>
              </View>
              <Group>
                {people.map((m, i) => {
                  const on = m.tenantId === me.tenantId && m.userId === me.userId;
                  return (
                    <Row
                      key={m.userId}
                      first={i === 0}
                      chevron={false}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${m.userName}, ${ROLE_LABEL[m.role]} di ${t.tenantName}`}
                      onPress={() => {
                        switchTo(m);
                        close();
                      }}
                    >
                      <View className="flex-1">
                        <Text variant="strong">{m.userName}</Text>
                        <Text variant="small">{ROLE_LABEL[m.role]}</Text>
                      </View>
                      {on ? <Check size={20} color={color.primary} strokeWidth={2.5} /> : null}
                    </Row>
                  );
                })}
              </Group>
            </View>
          );
        })}
        <Text variant="small" className="-mt-4 px-1">
          Data tiap usaha terpisah. Saat berganti usaha, ponsel hanya memuat data usaha itu, sama seperti aturan Row-Level Security di web.
        </Text>

        <Section title="Uji coba">
          <Group>
            <Row first>
              <View className="flex-1 gap-0.5">
                <Text variant="strong">Simulasikan tanpa sinyal</Text>
                <Text variant="small">{online ? "Catatan langsung dikirim." : `${pending} catatan menunggu. Semuanya terkirim begitu sinyal kembali.`}</Text>
              </View>
              <Switch
                value={!online}
                onValueChange={(v) => setOnline(!v)}
                trackColor={{ true: color.primary, false: color.input }}
                thumbColor={color.white}
                accessibilityLabel="Simulasikan tanpa sinyal"
              />
            </Row>
          </Group>
          <Button variant="outline" icon={RotateCcw} label="Kembalikan data demo ke awal" onPress={resetDemo} />
        </Section>

        <View className="border-border gap-1.5 border-t pt-4">
          <View className="mb-1 flex-row items-center gap-2">
            <InventaMark size={20} />
            <Text className="font-display text-[16px]">Inventa</Text>
          </View>
          <Text variant="small">
            Inventa adalah proyek contoh oleh <Text className="font-body-semibold text-foreground text-[13px]">SCRIPTA Team</Text>. Usaha, orang, dan nomor di
            sini fiktif. Tanggal demo dikunci di 21 Des 2026.
          </Text>
          <Text accessibilityRole="link" className="font-body-semibold text-primary text-[14px] underline" onPress={() => Linking.openURL("https://scripta.web.id")}>
            scripta.web.id
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
