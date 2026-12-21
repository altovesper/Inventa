"use client";

import { type Inventa, type TenantSession, type Tx, createDatabase, myTenants, seed, withTenant } from "@inventa/db";
import { sql } from "drizzle-orm";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react";

// The whole demo runs on Postgres compiled to WebAssembly, in this tab.
// Data is kept in IndexedDB so changes survive a reload; bump the version
// when the schema or seed changes.
const DATA_DIR = "idb://inventa-demo-v1";
const USER_KEY = "inventa.demo-user";
export const DEFAULT_USER_EMAIL = "hendra@inventa.test";

let instance: Promise<Inventa> | null = null;

function openDatabase(): Promise<Inventa> {
  instance ??= (async () => {
    // Relaxed durability flushes to IndexedDB in the background, and on a
    // fresh browser that flush raced the first seed and rejected (ENOENT).
    const db = await createDatabase({ dataDir: DATA_DIR });
    const seeded = await db.admin.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM tenants`);
    if ((seeded.rows[0]?.n ?? 0) === 0) await seed(db);
    return db;
  })();
  return instance;
}

export async function resetDemoData() {
  const db = await openDatabase();
  // Finish any pending flush before closing, or it fails against a deleted store.
  await db.client.syncToFs();
  await db.client.close();
  instance = null;
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(`/pglite/${DATA_DIR.replace("idb://", "")}`);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
  window.location.reload();
}

export type DemoUser = {
  id: string;
  name: string;
  email: string;
};

export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  accentColor: string;
  businessType: "grocery" | "cafe" | "pharmacy";
  role: TenantSession["role"];
}

interface DataState {
  db: Inventa;
  user: DemoUser;
  users: DemoUser[];
  tenants: TenantSummary[];
  setUser: (id: string) => void;
  /** Bumped after every write so readers refetch. */
  version: number;
  invalidate: () => void;
}

const DataContext = createContext<DataState | null>(null);

type Boot = { status: "loading" } | { status: "error"; error: Error } | { status: "ready"; state: Omit<DataState, "version" | "invalidate" | "setUser"> };

export function DataProvider({ children, fallback, failure }: {
  children: React.ReactNode;
  fallback: React.ReactNode;
  failure: (error: Error, retry: () => void) => React.ReactNode;
}) {
  const [boot, setBoot] = useState<Boot>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const db = await openDatabase();
      const users = (
        await db.admin.execute<DemoUser>(sql`SELECT id, name, email FROM users ORDER BY name`)
      ).rows;
      const stored = window.localStorage.getItem(USER_KEY);
      const user = users.find((u) => u.id === (userId ?? stored)) ?? users.find((u) => u.email === DEFAULT_USER_EMAIL)!;
      const tenants = (await myTenants(db, user.id)) as TenantSummary[];
      if (!cancelled) setBoot({ status: "ready", state: { db, user, users, tenants } });
    })().catch((error: Error) => !cancelled && setBoot({ status: "error", error }));
    return () => {
      cancelled = true;
    };
  }, [attempt, userId]);

  const invalidate = useCallback(() => setVersion((v) => v + 1), []);
  const setUser = useCallback((id: string) => {
    window.localStorage.setItem(USER_KEY, id);
    setUserId(id);
  }, []);

  const value = useMemo<DataState | null>(
    () => (boot.status === "ready" ? { ...boot.state, version, invalidate, setUser } : null),
    [boot, version, invalidate, setUser],
  );

  if (boot.status === "error") return failure(boot.error, () => setAttempt((a) => a + 1));
  if (!value) return fallback;
  return <DataContext value={value}>{children}</DataContext>;
}

export function useData(): DataState {
  const ctx = use(DataContext);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}

export type QueryState<T> =
  | { status: "loading"; data?: undefined; error?: undefined }
  | { status: "error"; error: Error; data?: undefined }
  | { status: "ready"; data: T; error?: undefined };

/** Runs a read inside the tenant's RLS session and re-runs it after any write. */
export function useTenantQuery<T>(
  tenantId: string | undefined,
  fn: (tx: Tx, session: TenantSession) => Promise<T>,
  deps: readonly unknown[] = [],
): QueryState<T> & { reload: () => void } {
  const { db, user, version } = useData();
  const [state, setState] = useState<QueryState<T>>({ status: "loading" });
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    withTenant(db, { tenantId, userId: user.id }, (tx, session) => fnRef.current(tx, session))
      .then((data) => !cancelled && setState({ status: "ready", data }))
      .catch((error: Error) => !cancelled && setState({ status: "error", error }));
    return () => {
      cancelled = true;
    };
  }, [db, user.id, tenantId, version, nonce, ...deps]);

  return { ...state, reload: () => setNonce((n) => n + 1) };
}

/** Runs a write in the tenant's session, then refreshes every reader. */
export function useTenantMutation() {
  const { db, user, invalidate } = useData();
  return useCallback(
    async <T,>(tenantId: string, fn: (tx: Tx, session: TenantSession) => Promise<T>): Promise<T> => {
      const result = await withTenant(db, { tenantId, userId: user.id }, fn);
      invalidate();
      return result;
    },
    [db, user.id, invalidate],
  );
}
