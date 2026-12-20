import { beforeAll, describe, expect, it } from "vitest";
import { DEMO_TODAY, type Inventa, createDatabase, loadToday, seed, withTenant } from "../src";
import { buildView, generateSeed, sliceTenant } from "../src/memory";

// The mobile app computes from seed rows in memory; the web app asks Postgres.
// Both must show the owner the same day.

let db: Inventa;
const rows = generateSeed();

beforeAll(async () => {
  db = await createDatabase();
  await seed(db, rows);
}, 60_000);

describe("in-memory view", () => {
  it.each(rows.tenants.map((t) => [t.slug, t.id!]))("matches Postgres for %s", async (_slug, tenantId) => {
    const owner = rows.memberships.find((m) => m.tenantId === tenantId && m.role === "owner")!.userId;
    const fromSql = await withTenant(db, { tenantId, userId: owner }, (tx) => loadToday(tx, DEMO_TODAY));
    const fromMemory = buildView(sliceTenant(rows, tenantId), DEMO_TODAY);

    expect(fromMemory.tasks).toEqual(fromSql.tasks);
    expect(fromMemory.stockValue).toBe(fromSql.stockValue);
    expect(fromMemory.products.map((p) => [p.sku, p.onHand, p.onOrder])).toEqual(fromSql.products.map((p) => [p.sku, p.onHand, p.onOrder]));
  });
});
