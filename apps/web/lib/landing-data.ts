import { DEMO_TODAY, HISTORY_DAYS, createDatabase, loadToday, runIsolationTests, seed, withTenant } from "@inventa/db";
import { type DailyTask, addDays, draftsFromTasks, whatsappMessage } from "@inventa/domain";
import { sql } from "drizzle-orm";
import type { ShelfProduct, ShelfTask } from "./shelf";
import { shelfInput } from "./shelf-input";

// Everything the landing page shows is computed here, at build time, from
// the same seed and the same Postgres schema the demo runs in the browser.
// No number on the page is typed by hand.

export interface LandingData {
  today: string;
  tenantName: string;
  tasks: Pick<DailyTask, "key" | "kind" | "title" | "detail" | "impact" | "impactLabel" | "dueOn">[];
  totalImpact: number;
  byKind: { kind: DailyTask["kind"]; count: number; impact: number }[];
  order: { supplierName: string; contactName: string | null; lines: { name: string; qty: number; unit: string }[]; message: string };
  trace: { productName: string; sku: string; unit: string; onHand: number; rows: { gap: boolean; date: string; label: string; delta: number; balance: number }[] };
  demo: {
    productName: string;
    unit: string;
    onHand: number;
    leadTimeDays: number;
    safetyDays: number;
    coverDays: number;
    packSize: number;
    packUnit: string;
    sellPrice: number;
    firstSaleOn: string;
    demand: [string, number][];
  };
  shelf: { products: ShelfProduct[]; tasks: ShelfTask[] };
  counts: { tenants: number; products: number; movements: number; historyDays: number };
  isolation: { passed: number; total: number; examples: { name: string; acting: string; target: string; passed: boolean }[] };
}

const LABEL: Record<string, string> = {
  receipt: "Barang masuk",
  sale: "Penjualan",
  usage: "Pemakaian",
  expired: "Kedaluwarsa",
  damaged: "Rusak",
  stocktake: "Opname",
  reversal: "Koreksi",
  adjustment: "Penyesuaian",
};

let cached: Promise<LandingData> | null = null;

export function loadLandingData(): Promise<LandingData> {
  cached ??= build();
  return cached;
}

async function build(): Promise<LandingData> {
  const db = await createDatabase();
  try {
    const rows = await seed(db);
    const tenant = rows.tenants.find((t) => t.slug === "sumber-rejeki")!;
    const owner = rows.users.find((u) => u.email === "hendra@inventa.test")!;
    const session = { tenantId: tenant.id!, userId: owner.id! };

    const view = await withTenant(db, session, (tx) => loadToday(tx, DEMO_TODAY));

    const reorders = view.tasks.filter((t) => t.kind === "reorder");
    const draft = draftsFromTasks(reorders, view.products, view.suppliers, view.today).drafts[0]!;
    const supplier = view.suppliers.find((s) => s.id === draft.supplierId)!;
    const message = whatsappMessage(draft, {
      businessName: tenant.name,
      orderNumber: "PO-2026-0042",
      contactName: supplier.contactName,
      senderName: "Hendra",
    });

    const oil = view.products.find((p) => p.sku === "MYK-2L")!;
    const { trace, demand } = await withTenant(db, session, async (tx) => {
      const trace = await tx.execute<{ day: string; type: string; issue_reason: string | null; delta: string; balance: string }>(sql`
        WITH m AS (
          SELECT mv.id, mv.occurred_at, mv.type, mv.issue_reason, sum(l.qty_delta) AS delta
          FROM movement_lines l JOIN movements mv ON mv.id = l.movement_id
          WHERE l.product_id = ${oil.id}
          GROUP BY mv.id
        )
        SELECT occurred_at::date::text AS day, type, issue_reason, delta,
               sum(delta) OVER (ORDER BY occurred_at, id) AS balance
        FROM m ORDER BY occurred_at DESC, id DESC LIMIT 60`);
      const demand = await tx.execute<{ day: string; qty_out: string }>(sql`
        SELECT day::text AS day, qty_out FROM daily_demand
        WHERE product_id = ${oil.id} AND day >= ${addDays(DEMO_TODAY, -28)}::date AND day < ${DEMO_TODAY}::date
        ORDER BY day`);
      return { trace: trace.rows, demand: demand.rows };
    });

    const isolation = await runIsolationTests(db, "ci");
    // One example per kind of attack, not four reads of the same pair.
    const PICK = ["Baca products", "Tulis data", "Ubah riwayat", "Pengamat menambah"];
    const firstCross = PICK.map((prefix) => isolation.checks.find((c) => c.name.startsWith(prefix))!).filter(Boolean);

    return {
      today: view.today,
      tenantName: tenant.name,
      tasks: view.tasks.map(({ key, kind, title, detail, impact, impactLabel, dueOn }) => ({ key, kind, title, detail, impact, impactLabel, dueOn })),
      totalImpact: view.summary.totalImpact,
      byKind: (["reorder", "expiry", "recount"] as const).map((kind) => {
        const list = view.tasks.filter((t) => t.kind === kind);
        return { kind, count: list.length, impact: list.reduce((s, t) => s + t.impact, 0) };
      }),
      order: {
        supplierName: supplier.name,
        contactName: supplier.contactName,
        lines: draft.lines.map((l) => ({ name: l.name, qty: l.qty, unit: l.unit })),
        message,
      },
      trace: {
        productName: oil.name,
        sku: oil.sku,
        unit: oil.baseUnit,
        onHand: oil.onHand,
        // The newest lines, plus the last delivery if it is further back,
        // so the card shows stock coming in as well as going out.
        rows: pickTrace(trace).map((r) => ({
          gap: r.gap,
          date: r.day,
          label: LABEL[r.type === "issue" ? (r.issue_reason ?? "sale") : r.type] ?? r.type,
          delta: Number(r.delta),
          balance: Number(r.balance),
        })),
      },
      demo: {
        productName: oil.name,
        unit: oil.baseUnit,
        onHand: oil.onHand,
        leadTimeDays: oil.leadTimeDays,
        safetyDays: oil.safetyDays,
        coverDays: oil.forecast.coverDays,
        packSize: oil.orderUnit?.factor ?? 1,
        packUnit: oil.orderUnit?.unit ?? oil.baseUnit,
        sellPrice: oil.sellPrice,
        firstSaleOn: addDays(DEMO_TODAY, -HISTORY_DAYS),
        demand: demand.map((d) => [d.day, Number(d.qty_out)]),
      },
      shelf: shelfInput(view),
      counts: {
        tenants: rows.tenants.length,
        products: rows.products.length,
        movements: rows.movements.length,
        historyDays: HISTORY_DAYS,
      },
      isolation: {
        passed: isolation.passed,
        total: isolation.checks.length,
        examples: firstCross.slice(0, 4).map((c) => ({
          name: c.name,
          acting: c.actingTenant,
          target: c.targetTenant,
          passed: c.result === "pass",
        })),
      },
    };
  } finally {
    await db.client.close();
  }
}

function pickTrace<T extends { type: string }>(rows: T[]): (T & { gap: boolean })[] {
  const plain = rows.map((r) => ({ ...r, gap: false }));
  const delivery = rows.findIndex((r) => r.type !== "issue");
  if (delivery < 0 || delivery < 5) return plain.slice(0, 5);
  return [...plain.slice(0, 3), { ...plain[delivery]!, gap: true }];
}
