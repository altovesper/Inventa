import { type DailyTask, type TaskKind, formatDate, formatRupiah, formatRupiahShort, taskDueLabel } from "@inventa/domain";
import { useRouter } from "expo-router";
import { ChevronDown, Clock3, Truck } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { tap } from "@/components/haptics";
import { EmptyState, Group, RankBox, Row, ScreenHeader, Section, Stamp, TenantMark } from "@/components/kit";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { arrivalLabel, openOrders } from "@/data/selectors";
import { useStore } from "@/data/store";
import { cn } from "@/lib/utils";
import { KIND, ROLE_LABEL, color } from "@/theme";

const KINDS = ["reorder", "expiry", "recount"] as const;

export default function Home() {
  const { view, rows, me, today } = useStore();
  const router = useRouter();
  const [filter, setFilter] = useState<TaskKind | null>(null);
  const orders = useMemo(() => openOrders(rows, view), [rows, view]);
  const tasks = filter ? view.tasks.filter((t) => t.kind === filter) : view.tasks;
  const total = view.summary.totalImpact;
  const impactOf = (kind: TaskKind) => view.tasks.filter((t) => t.kind === kind).reduce((a, t) => a + t.impact, 0);

  return (
    <ScrollView className="flex-1" contentContainerClassName="pb-10">
      <ScreenHeader
        title="Hari ini"
        top={
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${me.tenantName}, masuk sebagai ${me.userName}. Ganti usaha atau pengguna`}
              onPress={() => {
                tap();
                router.push("/akun");
              }}
              className="active:bg-secondary -ml-1.5 flex-1 flex-row items-center gap-2.5 rounded-lg p-1.5"
            >
              <TenantMark type={me.businessType} accent={me.accentColor} />
              <View className="flex-1">
                <View className="flex-row items-center gap-1">
                  <Text className="font-body-semibold shrink text-[15px] leading-5" numberOfLines={1}>
                    {me.tenantName}
                  </Text>
                  <ChevronDown size={15} color={color.muted} strokeWidth={2.4} />
                </View>
                <Text variant="small" numberOfLines={1}>
                  {me.userName} · {ROLE_LABEL[me.role]}
                </Text>
              </View>
            </Pressable>
          </>
        }
      >
        <Text variant="muted" className="mt-0.5">
          {formatDate(today, { weekday: true })} · {view.tasks.length === 0 ? "tidak ada yang mendesak" : `${view.tasks.length} hal perlu diurus`}
        </Text>
      </ScreenHeader>

      <View className="gap-7 px-4 pt-2">
        <Card>
          <View className="px-4 pb-3 pt-4">
            <Text variant="small">Dipertaruhkan bila tidak diurus hari ini</Text>
            <Text className="font-display mt-1 text-[34px] leading-[40px] tracking-tight">{formatRupiah(total)}</Text>
            <View className="mt-3 h-2 flex-row gap-0.5 overflow-hidden rounded-[1px]" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {total > 0 ? (
                KINDS.map((k) => {
                  const v = impactOf(k);
                  return v > 0 ? <View key={k} className={cn(filter && filter !== k && "opacity-25")} style={{ flex: v, backgroundColor: KIND[k].fg }} /> : null;
                })
              ) : (
                <View className="bg-secondary flex-1" />
              )}
            </View>
          </View>
          <View className="px-1.5 pb-1.5">
            {KINDS.map((kind) => {
              const count = view.summary.byKind[kind];
              const on = filter === kind;
              return (
                <Pressable
                  key={kind}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on, disabled: count === 0 }}
                  accessibilityLabel={`${KIND[kind].label}, ${count} tugas, ${formatRupiah(impactOf(kind))}. ${on ? "Tampilkan semua" : "Saring daftar"}`}
                  disabled={count === 0}
                  onPress={() => {
                    tap();
                    setFilter(on ? null : kind);
                  }}
                  className={cn("min-h-11 flex-row items-center gap-2.5 rounded-lg px-2.5", on ? "bg-secondary" : "active:bg-secondary", count === 0 && "opacity-40")}
                >
                  <View className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: KIND[kind].fg }} />
                  <Text className="text-[15px]">{KIND[kind].label}</Text>
                  <Text variant="code" className="text-muted-foreground text-[12px]">
                    ×{count}
                  </Text>
                  <View className="flex-1" />
                  <Text className="font-body-medium text-[15px]">{formatRupiah(impactOf(kind))}</Text>
                </Pressable>
              );
            })}
          </View>
          <View className="border-border flex-row border-t">
            {[
              { label: "Nilai stok", value: formatRupiahShort(view.stockValue) },
              { label: "Dalam jalan", value: `${view.products.filter((p) => p.onOrder > 0).length} produk` },
              { label: "Produk", value: String(view.products.length) },
            ].map((stat, i) => (
              <View key={stat.label} className={cn("flex-1 gap-0.5 px-4 py-3", i > 0 && "border-border border-l")}>
                <Text variant="small">{stat.label}</Text>
                <Text className="font-body-semibold text-[15px] leading-5">{stat.value}</Text>
              </View>
            ))}
          </View>
        </Card>

        {orders.length > 0 ? (
          <Section title="Barang datang" aside={`${orders.length} pesanan`}>
            <Group>
              {orders.slice(0, 4).map((o, i) => {
                const arrival = arrivalLabel(o.expectedOn, today);
                const items = o.lines.map((l) => l.name).join(", ");
                return (
                  <Row
                    key={o.id}
                    first={i === 0}
                    accessibilityLabel={`${items} dari ${o.supplierName}, ${arrival.text}. Terima barang`}
                    onPress={() => router.push({ pathname: "/pesanan/[id]", params: { id: o.id } })}
                  >
                    <View className="flex-1 gap-0.5">
                      <View className="flex-row items-center gap-1.5">
                        <Truck size={14} color={arrival.late ? color.reorder : color.primary} strokeWidth={2.4} />
                        <Text className={cn("font-body-semibold text-[13px] leading-[18px]", arrival.late ? "text-reorder" : "text-primary")}>{arrival.text}</Text>
                      </View>
                      <Text variant="strong" numberOfLines={1}>
                        {items}
                      </Text>
                      <Text variant="small" numberOfLines={1}>
                        {o.supplierName} · <Text variant="code" className="text-muted-foreground text-[12px]">{o.number}</Text>
                      </Text>
                    </View>
                  </Row>
                );
              })}
            </Group>
          </Section>
        ) : null}

        <Section title={filter ? `Daftar kerja · ${KIND[filter].label}` : "Daftar kerja"} aside="urut nilai Rupiah">
          <Group>
            {tasks.length === 0 ? (
              <EmptyState title="Semua beres." body="Tidak ada barang yang perlu dipesan, ditarik, atau dihitung ulang. Daftar ini disusun ulang tiap pagi." />
            ) : (
              tasks.map((t, i) => <TaskRow key={t.key} task={t} rank={i + 1} first={i === 0} />)
            )}
          </Group>
          {filter ? (
            <Pressable accessibilityRole="button" onPress={() => setFilter(null)} className="self-start px-1 py-2">
              <Text className="font-body-semibold text-primary text-[15px]">Tampilkan semua tugas</Text>
            </Pressable>
          ) : null}
        </Section>

        <Text variant="small" className="px-1">
          Data contoh {me.tenantName}. Tanggal demo dikunci di {formatDate(today)} agar angka selalu sama.
        </Text>
      </View>
    </ScrollView>
  );
}

function TaskRow({ task, rank, first }: { task: DailyTask; rank: number; first: boolean }) {
  const router = useRouter();
  const { today } = useStore();
  const kind = KIND[task.kind];
  const due = taskDueLabel(task, today);
  const [amount, ...rest] = task.impactLabel.split(" ");
  return (
    <Row
      first={first}
      inset={60}
      className="items-start py-3.5"
      accessibilityLabel={`${rank}. ${kind.label}, ${due.text}: ${task.title}. ${task.impactLabel}`}
      onPress={() => router.push({ pathname: "/tugas/[key]", params: { key: task.key } })}
    >
      <View className="pt-0.5">
        <RankBox n={rank} />
      </View>
      <View className="flex-1 gap-1">
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Stamp tone={task.kind} />
          <View className="flex-row items-center gap-1">
            {due.late ? <Clock3 size={13} color={color.reorder} strokeWidth={2.5} /> : null}
            <Text className={cn("text-[13px] leading-[18px]", due.late ? "font-body-semibold text-reorder" : "text-muted-foreground")}>{due.text}</Text>
          </View>
        </View>
        <Text variant="strong" className="leading-[22px]">
          {task.title}
        </Text>
        <Text variant="small" numberOfLines={2}>
          <Text className="font-body-semibold text-foreground text-[13px] leading-[18px]">{amount}</Text> {rest.join(" ")}
        </Text>
      </View>
    </Row>
  );
}
