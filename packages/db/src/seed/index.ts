import type { PgTable } from "drizzle-orm/pg-core";
import type { Inventa } from "../client";
import * as s from "../schema";
import { type SeedRows, generateSeed } from "./generate";

export { DEMO_TODAY, HISTORY_DAYS, generateSeed } from "./generate";

/** Loads the demo data as admin. Insert order follows foreign keys. */
export async function seed({ admin }: Inventa, rows: SeedRows = generateSeed()): Promise<SeedRows> {
  const plan: [PgTable, unknown[]][] = [
    [s.users, rows.users],
    [s.tenants, rows.tenants],
    [s.memberships, rows.memberships],
    [s.warehouses, rows.warehouses],
    [s.categories, rows.categories],
    [s.suppliers, rows.suppliers],
    [s.products, rows.products],
    [s.productUnits, rows.productUnits],
    [s.batches, rows.batches],
    [s.purchaseOrders, rows.purchaseOrders],
    [s.purchaseOrderLines, rows.purchaseOrderLines],
    [s.movements, rows.movements],
    [s.movementLines, rows.movementLines],
    [s.stocktakes, rows.stocktakes],
    [s.stocktakeLines, rows.stocktakeLines],
    [s.auditLogs, rows.auditLogs],
  ];
  await admin.transaction(async (tx) => {
    for (const [table, values] of plan) {
      for (let i = 0; i < values.length; i += 500) {
        await tx.insert(table).values(values.slice(i, i + 500) as never);
      }
    }
  });
  return rows;
}
