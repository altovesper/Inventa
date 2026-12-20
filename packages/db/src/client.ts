import { PGlite, type PGliteOptions } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { type PgliteDatabase, drizzle } from "drizzle-orm/pglite";
import { migrations } from "./migrations.generated";
import * as schema from "./schema";

export type Database = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export interface Inventa {
  client: PGlite;
  /** Admin connection (superuser). Used for migrations, seed and the isolation test harness only. */
  admin: Database;
}

/** Postgres in WebAssembly: the same schema and policies as production, in the browser or in tests. */
export async function createDatabase(options: PGliteOptions = {}): Promise<Inventa> {
  const client = await PGlite.create(options);
  const admin = drizzle({ client, schema });
  await migrate(client);
  return { client, admin };
}

async function migrate(client: PGlite) {
  await client.exec(`CREATE TABLE IF NOT EXISTS __migrations (tag text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await client.query<{ tag: string }>(`SELECT tag FROM __migrations`)).rows.map((r) => r.tag));
  for (const m of migrations) {
    if (done.has(m.tag)) continue;
    await client.transaction(async (tx) => {
      for (const statement of m.statements) await tx.exec(statement);
      await tx.query(`INSERT INTO __migrations (tag) VALUES ($1)`, [m.tag]);
    });
  }
}

export type Role = "owner" | "manager" | "warehouse_staff" | "viewer";

export interface TenantSession {
  tenantId: string;
  userId: string;
  role: Role;
}

export class AccessError extends Error {
  override name = "AccessError";
}

/**
 * Runs `fn` as the restricted app role with one tenant in scope. Every query
 * inside is filtered by Postgres RLS, so code here cannot read or write
 * another tenant's rows even by mistake.
 */
export async function withTenant<T>(
  { admin }: Inventa,
  input: { tenantId: string; userId: string },
  fn: (tx: Tx, session: TenantSession) => Promise<T>,
): Promise<T> {
  const membership = await admin.query.memberships.findFirst({
    where: (m, { and, eq }) => and(eq(m.tenantId, input.tenantId), eq(m.userId, input.userId), eq(m.status, "active")),
  });
  if (!membership) throw new AccessError("Kamu tidak tergabung di usaha ini");

  const session: TenantSession = { ...input, role: membership.role };
  return admin.transaction(async (tx) => {
    await tx.execute(sql`
      SELECT set_config('app.tenant_id', ${session.tenantId}, true),
             set_config('app.user_id', ${session.userId}, true),
             set_config('app.role', ${session.role}, true)`);
    await tx.execute(sql`SET LOCAL ROLE inventa_app`);
    return fn(tx, session);
  });
}

/** Businesses the user belongs to, for the tenant switcher. */
export async function myTenants({ admin }: Inventa, userId: string) {
  return admin.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.user_id', ${userId}, true)`);
    await tx.execute(sql`SET LOCAL ROLE inventa_app`);
    const result = await tx.execute<{
      id: string;
      name: string;
      slug: string;
      accent_color: string;
      business_type: "grocery" | "cafe" | "pharmacy";
      role: Role;
    }>(sql`SELECT * FROM my_tenants()`);
    return result.rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      accentColor: r.accent_color,
      businessType: r.business_type,
      role: r.role,
    }));
  });
}
