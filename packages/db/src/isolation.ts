import { sql } from "drizzle-orm";
import { type Inventa, withTenant } from "./client";
import { isolationTestResults, isolationTestRuns } from "./schema";

// Runs real queries as one tenant aimed at another tenant's rows and records
// what Postgres let through. Shown live in the isolation panel and run in CI.

export interface IsolationCheck {
  name: string;
  sql: string;
  actingTenant: string;
  targetTenant: string;
  rowsVisible: number;
  result: "pass" | "fail";
  detail: string;
}

export interface IsolationRun {
  runId: string;
  passed: number;
  failed: number;
  checks: IsolationCheck[];
}

const READ_TABLES = ["products", "movements", "movement_lines", "batches", "suppliers", "purchase_orders", "stocktake_lines", "audit_logs"] as const;

export async function runIsolationTests(db: Inventa, trigger: "manual" | "ci" | "demo" = "demo"): Promise<IsolationRun> {
  const { admin } = db;
  const tenants = (await admin.execute<{ id: string; name: string }>(sql`SELECT id, name FROM tenants ORDER BY name`)).rows;
  const owners = (
    await admin.execute<{ tenant_id: string; user_id: string; role: string }>(
      sql`SELECT tenant_id, user_id, role FROM memberships WHERE status = 'active'`,
    )
  ).rows;
  const memberOf = (tenantId: string, role?: string) =>
    owners.find((m) => m.tenant_id === tenantId && (role === undefined || m.role === role));

  const checks: IsolationCheck[] = [];
  const record = (c: Omit<IsolationCheck, "result"> & { ok: boolean }) =>
    checks.push({ ...c, result: c.ok ? "pass" : "fail" });

  for (const a of tenants) {
    const actor = memberOf(a.id, "owner")!;
    for (const b of tenants) {
      if (a.id === b.id) continue;

      for (const table of READ_TABLES) {
        const query = `SELECT count(*) FROM ${table} WHERE tenant_id = '${b.id}'`;
        const visible = await withTenant(db, { tenantId: a.id, userId: actor.user_id }, async (tx) =>
          Number((await tx.execute<{ count: string }>(sql.raw(query))).rows[0]!.count),
        );
        record({
          name: `Baca ${table} milik usaha lain`,
          sql: query,
          actingTenant: a.name,
          targetTenant: b.name,
          rowsVisible: visible,
          ok: visible === 0,
          detail: visible === 0 ? "Tidak ada baris yang terlihat" : `${visible} baris bocor`,
        });
      }

      const insert = `INSERT INTO suppliers (id, tenant_id, name) VALUES (gen_random_uuid(), '${b.id}', 'Pemasok titipan')`;
      const insertError = await expectError(() =>
        withTenant(db, { tenantId: a.id, userId: actor.user_id }, (tx) => tx.execute(sql.raw(insert))),
      );
      record({
        name: "Tulis data ke usaha lain",
        sql: insert,
        actingTenant: a.name,
        targetTenant: b.name,
        rowsVisible: 0,
        ok: insertError !== null,
        detail: insertError ?? "Baris berhasil ditulis ke usaha lain",
      });

      const update = `UPDATE products SET sell_price = 1 WHERE tenant_id = '${b.id}'`;
      const updated = await withTenant(db, { tenantId: a.id, userId: actor.user_id }, async (tx) => {
        const r = await tx.execute(sql.raw(update));
        return r.affectedRows ?? 0;
      });
      record({
        name: "Ubah harga produk usaha lain",
        sql: update,
        actingTenant: a.name,
        targetTenant: b.name,
        rowsVisible: updated,
        ok: updated === 0,
        detail: updated === 0 ? "0 baris berubah" : `${updated} baris berubah`,
      });
    }
  }

  const first = tenants[0]!;
  const second = tenants[1]!;

  // A request that forgot to set a tenant sees nothing at all.
  const noContext = "SELECT count(*) FROM products";
  const leaked = await admin.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE inventa_app`);
    return Number((await tx.execute<{ count: string }>(sql.raw(noContext))).rows[0]!.count);
  });
  record({
    name: "Kueri tanpa konteks usaha",
    sql: noContext,
    actingTenant: "(tanpa usaha)",
    targetTenant: "semua",
    rowsVisible: leaked,
    ok: leaked === 0,
    detail: leaked === 0 ? "Tidak ada baris yang terlihat" : `${leaked} baris terlihat`,
  });

  // Even the database owner cannot rewrite stock history.
  const rewrite = "UPDATE movement_lines SET qty_delta = qty_delta * 2";
  const rewriteError = await expectError(() => admin.execute(sql.raw(rewrite)));
  record({
    name: "Ubah riwayat mutasi (sebagai pemilik basis data)",
    sql: rewrite,
    actingTenant: "superuser",
    targetTenant: "semua",
    rowsVisible: 0,
    ok: rewriteError !== null,
    detail: rewriteError ?? "Riwayat berhasil diubah",
  });

  // A child row cannot point at another tenant's parent, even as owner.
  const [foreignProduct] = (
    await admin.execute<{ id: string }>(sql`SELECT id FROM products WHERE tenant_id = ${second.id} LIMIT 1`)
  ).rows;
  const [ownMovement] = (
    await admin.execute<{ id: string; warehouse: string }>(
      sql`SELECT m.id, (SELECT id FROM warehouses w WHERE w.tenant_id = m.tenant_id LIMIT 1) AS warehouse
          FROM movements m WHERE m.tenant_id = ${first.id} LIMIT 1`,
    )
  ).rows;
  const crossFk = `INSERT INTO movement_lines (id, tenant_id, movement_id, product_id, warehouse_id, qty_delta, unit_cost) VALUES (gen_random_uuid(), '${first.id}', '${ownMovement!.id}', '${foreignProduct!.id}', '${ownMovement!.warehouse}', 1, 0)`;
  const fkError = await expectError(() => admin.execute(sql.raw(crossFk)));
  record({
    name: "Mutasi menunjuk produk usaha lain",
    sql: crossFk,
    actingTenant: first.name,
    targetTenant: second.name,
    rowsVisible: 0,
    ok: fkError !== null,
    detail: fkError ?? "Baris tersimpan",
  });

  // Roles inside a tenant.
  const viewer = owners.find((m) => m.role === "viewer");
  if (viewer) {
    const q = `INSERT INTO suppliers (id, tenant_id, name) VALUES (gen_random_uuid(), '${viewer.tenant_id}', 'Coba tambah')`;
    const err = await expectError(() => withTenant(db, { tenantId: viewer.tenant_id, userId: viewer.user_id }, (tx) => tx.execute(sql.raw(q))));
    record({
      name: "Pengamat menambah pemasok",
      sql: q,
      actingTenant: tenants.find((t) => t.id === viewer.tenant_id)!.name,
      targetTenant: "usaha sendiri",
      rowsVisible: 0,
      ok: err !== null,
      detail: err ?? "Pengamat bisa menulis",
    });
  }
  const staff = owners.find((m) => m.role === "warehouse_staff");
  if (staff) {
    const q = "UPDATE products SET sell_price = sell_price + 1000";
    const changed = await withTenant(db, { tenantId: staff.tenant_id, userId: staff.user_id }, async (tx) => (await tx.execute(sql.raw(q))).affectedRows ?? 0);
    record({
      name: "Staf gudang mengubah harga jual",
      sql: q,
      actingTenant: tenants.find((t) => t.id === staff.tenant_id)!.name,
      targetTenant: "usaha sendiri",
      rowsVisible: changed,
      ok: changed === 0,
      detail: changed === 0 ? "0 baris berubah" : `${changed} harga berubah`,
    });
  }

  const passed = checks.filter((c) => c.result === "pass").length;
  const failed = checks.length - passed;
  const [run] = await admin.insert(isolationTestRuns).values({ id: crypto.randomUUID(), trigger, passed, failed }).returning();
  await admin.insert(isolationTestResults).values(
    checks.map((c) => ({
      id: crypto.randomUUID(),
      runId: run!.id,
      testName: c.name,
      sql: c.sql,
      actingTenantId: tenants.find((t) => t.name === c.actingTenant)?.id ?? first.id,
      targetTenantId: tenants.find((t) => t.name === c.targetTenant)?.id ?? first.id,
      rowsVisible: c.rowsVisible,
      result: c.result,
      detail: c.detail,
    })),
  );
  return { runId: run!.id, passed, failed, checks };
}

async function expectError(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    return `Ditolak: ${(e as Error).message}`;
  }
}
