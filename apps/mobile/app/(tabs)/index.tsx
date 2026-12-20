import { type DailyTask, type TaskKind, formatDate, formatRupiah } from "@inventa/domain";
import { useRouter } from "expo-router";
import { ChevronDown, ChevronRight, Truck } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Card, EmptyState, Eyebrow, PineHeader, Stamp, SyncChip, TenantMark, tap } from "@/components/ui";
import { arrivalLabel, openOrders } from "@/data/selectors";
import { useStore } from "@/data/store";
import { KIND, ROLE_LABEL, color, font, hairline, radius, type } from "@/theme";

export default function Home() {
  const { view, rows, me, today } = useStore();
  const router = useRouter();
  const [filter, setFilter] = useState<TaskKind | null>(null);
  const orders = useMemo(() => openOrders(rows, view), [rows, view]);
  const tasks = filter ? view.tasks.filter((t) => t.kind === filter) : view.tasks;
  const total = view.summary.totalImpact;

  return (
    <View style={{ flex: 1 }}>
      <PineHeader>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${me.tenantName}, masuk sebagai ${me.userName}. Ganti usaha atau pengguna`}
          onPress={() => {
            tap();
            router.push("/akun");
          }}
          style={styles.who}
        >
          <TenantMark name={me.tenantName} accent={me.accentColor} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={styles.tenant} numberOfLines={1}>
                {me.tenantName}
              </Text>
              <ChevronDown size={16} color={color.sheet} strokeWidth={2.5} />
            </View>
            <Text style={styles.user} numberOfLines={1}>
              {me.userName} · {ROLE_LABEL[me.role]}
            </Text>
          </View>
          <SyncChip />
        </Pressable>
      </PineHeader>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 22 }}>
        <View>
          <Eyebrow>Hari ini · {formatDate(today, { weekday: true })}</Eyebrow>
          <Text style={[type.h1, { marginTop: 8 }]} accessibilityRole="header">
            {view.tasks.length === 0 ? "Tidak ada yang mendesak hari ini." : `${view.tasks.length} hal perlu diurus hari ini.`}
          </Text>
        </View>

        <Card>
          <View style={styles.recapHead}>
            <Text style={[type.label, { color: color.ink }]}>Rekap hari ini</Text>
            {filter ? (
              <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setFilter(null)}>
                <Text style={styles.clear}>Tampilkan semua</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            {(["reorder", "expiry", "recount"] as const).map((kind) => {
              const count = view.summary.byKind[kind];
              const impact = view.tasks.filter((t) => t.kind === kind).reduce((a, t) => a + t.impact, 0);
              const on = filter === kind;
              return (
                <Pressable
                  key={kind}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on, disabled: count === 0 }}
                  accessibilityLabel={`${KIND[kind].label}, ${count} tugas, ${formatRupiah(impact)}. Saring daftar`}
                  disabled={count === 0}
                  onPress={() => {
                    tap();
                    setFilter(on ? null : kind);
                  }}
                  style={[styles.recapRow, on && { backgroundColor: KIND[kind].bg }, count === 0 && { opacity: 0.45 }]}
                >
                  <View style={[styles.dot, { backgroundColor: KIND[kind].fg }]} />
                  <Text style={type.body}>
                    {KIND[kind].label} <Text style={type.mono}>×{count}</Text>
                  </Text>
                  <View style={styles.leader} />
                  <Text style={styles.recapAmount}>{formatRupiah(impact)}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.totalRow}>
            <Text style={type.strong}>Dipertaruhkan</Text>
            <View>
              <Text style={styles.total}>{formatRupiah(total)}</Text>
              <View style={styles.tally} />
              <View style={[styles.tally, { marginTop: 2 }]} />
            </View>
          </View>
        </Card>

        {orders.length > 0 ? (
          <View style={{ gap: 10 }}>
            <View style={styles.sectionHead}>
              <Text style={type.h2}>Barang datang</Text>
              <Text style={type.mono}>{orders.length} pesanan</Text>
            </View>
            {orders.slice(0, 4).map((o) => {
              const arrival = arrivalLabel(o.expectedOn, today);
              return (
                <Pressable
                  key={o.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${o.supplierName}, ${o.lines.length} barang, ${arrival.text}. Terima barang`}
                  onPress={() => {
                    tap();
                    router.push({ pathname: "/pesanan/[id]", params: { id: o.id } });
                  }}
                  style={({ pressed }) => [styles.order, pressed && { backgroundColor: color.paper }]}
                >
                  <View style={styles.truck}>
                    <Truck size={20} color={color.teal} strokeWidth={2.25} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.strong} numberOfLines={1}>
                      {o.supplierName}
                    </Text>
                    <Text style={type.bodySmall} numberOfLines={1}>
                      {o.lines.map((l) => l.name).join(", ")}
                    </Text>
                    <Text style={[styles.arrival, arrival.late && { color: color.rust }]}>
                      {o.number} · {arrival.text}
                    </Text>
                  </View>
                  <ChevronRight size={20} color={color.faint} />
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <View style={styles.sectionHead}>
            <Text style={type.h2}>Daftar kerja</Text>
            <Text style={type.mono}>urut Rupiah</Text>
          </View>
          {tasks.length === 0 ? (
            <Card>
              <EmptyState
                title="Semua beres."
                body="Tidak ada barang yang perlu dipesan, ditarik, atau dihitung ulang. Daftar ini disusun ulang tiap pagi."
              />
            </Card>
          ) : (
            <Card>
              {tasks.map((t, i) => (
                <TaskRow key={t.key} task={t} rank={i + 1} last={i === tasks.length - 1} />
              ))}
            </Card>
          )}
          <Text style={[type.bodySmall, { fontSize: 13 }]}>
            Data contoh {me.tenantName}. Tanggal demo dikunci di {formatDate(today)} agar angka selalu sama.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function TaskRow({ task, rank, last }: { task: DailyTask; rank: number; last: boolean }) {
  const router = useRouter();
  const [amount, ...rest] = task.impactLabel.split(" ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${rank}. ${KIND[task.kind].label}: ${task.title}. ${task.impactLabel}`}
      onPress={() => {
        tap();
        router.push({ pathname: "/tugas/[key]", params: { key: task.key } });
      }}
      style={({ pressed }) => [styles.task, !last && styles.taskDivider, pressed && { backgroundColor: color.paper }]}
    >
      <View style={[styles.rank, rank === 1 && { backgroundColor: color.ink }]}>
        <Text style={[styles.rankText, rank === 1 && { color: color.sheet }]}>{String(rank).padStart(2, "0")}</Text>
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Stamp label={KIND[task.kind].label} fg={KIND[task.kind].fg} bg={KIND[task.kind].bg} />
        <Text style={styles.taskTitle}>{task.title}</Text>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <Text style={styles.taskAmount}>{amount}</Text>
          <Text style={[type.bodySmall, { fontSize: 13, flexShrink: 1 }]} numberOfLines={1}>
            {rest.join(" ")}
          </Text>
        </View>
      </View>
      <ChevronRight size={20} color={color.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  tenant: { fontFamily: font.display, fontSize: 19, color: color.sheet, flexShrink: 1 },
  user: { fontFamily: font.body, fontSize: 13.5, color: "#FFFDF8CC" },
  recapHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 40,
    backgroundColor: color.tealSoft,
    borderBottomWidth: hairline,
    borderBottomColor: color.ink,
  },
  clear: { fontFamily: font.bodySemi, fontSize: 14, color: color.teal },
  recapRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, paddingHorizontal: 6, marginHorizontal: -6, borderRadius: radius.sm },
  dot: { width: 10, height: 10, borderRadius: 2 },
  leader: { flex: 1, borderBottomWidth: 2, borderStyle: "dotted", borderColor: color.line, marginTop: 8 },
  recapAmount: { fontFamily: font.mono, fontSize: 14.5, color: color.ink, fontVariant: ["tabular-nums"] },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: hairline,
    borderTopColor: color.ink,
  },
  total: { fontFamily: font.display, fontSize: 26, color: color.ink, fontVariant: ["tabular-nums"] },
  tally: { height: 1.5, backgroundColor: color.rust, marginTop: 1 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  order: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: color.sheet,
    borderWidth: hairline,
    borderColor: color.ink,
    borderRadius: radius.md,
  },
  truck: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: color.tealSoft, alignItems: "center", justifyContent: "center" },
  arrival: { fontFamily: font.monoMedium, fontSize: 12, color: color.teal, marginTop: 2 },
  task: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  taskDivider: { borderBottomWidth: hairline, borderBottomColor: color.lineSoft },
  rank: { width: 30, height: 30, borderWidth: hairline, borderColor: color.ink, borderRadius: radius.xs, alignItems: "center", justifyContent: "center", alignSelf: "flex-start" },
  rankText: { fontFamily: font.mono, fontSize: 12, color: color.ink },
  taskTitle: { fontFamily: font.display, fontSize: 18, lineHeight: 22, color: color.ink },
  taskAmount: { fontFamily: font.display, fontSize: 18, color: color.ink, fontVariant: ["tabular-nums"] },
});

