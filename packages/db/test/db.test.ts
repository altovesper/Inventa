import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import {
  AccessError,
  DEMO_TODAY,
  type Inventa,
  createDatabase,
  generateSeed,
  loadToday,
  myTenants,
  runIsolationTests,
  seed,
  withTenant,
} from "../src";

let db: Inventa;
let rows: ReturnType<typeof generateSeed>;
const tenantId = (slug: string) => rows.tenants.find((t) => t.slug === slug)!.id;
const userId = (email: string) => rows.users.find((u) => u.email === email)!.id;

beforeAll(async () => {
  db = await createDatabase();
  rows = await seed(db);
}, 60_000);

describe("seed", () => {
  it("is deterministic", () => {
    expect(JSON.stringify(generateSeed())).toBe(JSON.stringify(rows));
  });

  it("never leaves stock negative", async () => {
    const negative = await db.admin.execute(sql`SELECT * FROM stock_balances WHERE qty < 0`);
    expect(negative.rows).toEqual([]);
  });
});

describe("tenant sessions", () => {
  it("only shows the signed-in tenant", async () => {
    const names = await withTenant(db, { tenantId: tenantId("kafe-teduh"), userId: userId("hendra@inventa.test") }, async (tx) =>
      (await tx.execute<{ name: string }>(sql`SELECT name FROM tenants`)).rows.map((r) => r.name),
    );
    expect(names).toEqual(["Kafe Teduh"]);
  });

  it("refuses a tenant the user does not belong to", async () => {
    await expect(
      withTenant(db, { tenantId: tenantId("sehat-sentosa"), userId: userId("hendra@inventa.test") }, async () => 0),
    ).rejects.toThrow(AccessError);
  });

  it("lists every business of a user for the switcher", async () => {
    const list = await myTenants(db, userId("hendra@inventa.test"));
    expect(list.map((t) => [t.name, t.role])).toEqual([
      ["Kafe Teduh", "owner"],
      ["Toko Sumber Rejeki", "owner"],
    ]);
  });
});

describe("ledger guards", () => {
  it("the app role cannot update or delete movements", async () => {
    await expect(
      withTenant(db, { tenantId: tenantId("sumber-rejeki"), userId: userId("hendra@inventa.test") }, (tx) =>
        tx.execute(sql`DELETE FROM movements`),
      ),
    ).rejects.toThrow();
  });
});

describe("isolation suite", () => {
  it("passes every check", async () => {
    const run = await runIsolationTests(db, "ci");
    const failures = run.checks.filter((c) => c.result === "fail");
    expect(failures).toEqual([]);
    expect(run.passed).toBeGreaterThan(50);
  }, 60_000);
});

describe("today", () => {
  const today = async (slug: string, email: string) =>
    withTenant(db, { tenantId: tenantId(slug), userId: userId(email) }, (tx) => loadToday(tx, DEMO_TODAY));

  it("gives each business a short, believable to-do list", async () => {
    for (const [slug, email] of [
      ["sumber-rejeki", "hendra@inventa.test"],
      ["kafe-teduh", "hendra@inventa.test"],
      ["sehat-sentosa", "sari@inventa.test"],
    ] as const) {
      const view = await today(slug, email);
      expect(view.tasks.length, slug).toBeGreaterThanOrEqual(3);
      expect(view.tasks.length, slug).toBeLessThanOrEqual(10);
      expect(new Set(view.tasks.map((t) => t.kind)).size, slug).toBeGreaterThanOrEqual(2);
    }
  });

  it("matches the demo snapshot", async () => {
    const view = await today("sumber-rejeki", "dimas@inventa.test");
    expect(view.tasks.map((t) => `${t.kind} | ${t.title} | ${t.impactLabel}`)).toMatchSnapshot();
  });
});
