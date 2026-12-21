import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEMO_TODAY, type MemoryView, type SeedRows, buildView, generateSeed, sliceTenant } from "@inventa/db/memory";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type LocalEvent, type MovementEvent, applyEvents, demoNow, localId, snoozesFor } from "./events";

const STORAGE_KEY = "inventa-mobile-v1";

export type Role = "owner" | "manager" | "warehouse_staff" | "viewer";

export interface Membership {
  tenantId: string;
  tenantName: string;
  accentColor: string;
  businessType: "grocery" | "cafe" | "pharmacy";
  userId: string;
  userName: string;
  role: Role;
}

export interface Toast {
  id: string;
  message: string;
  /** Event that the "Batalkan" button reverses. */
  undoEventId?: string;
}

interface Persisted {
  tenantId: string;
  userId: string;
  events: LocalEvent[];
  pending: string[];
  online: boolean;
  /** Opname counts in progress, per tenant then product. */
  counts: Record<string, Record<string, number>>;
}

interface Store {
  today: string;
  me: Membership;
  memberships: Membership[];
  /** Seed plus local events, already cut down to the active tenant. */
  rows: SeedRows;
  view: MemoryView;
  events: LocalEvent[];
  online: boolean;
  pending: number;
  counts: Record<string, number>;
  toast: Toast | null;
  switchTo(m: Membership): void;
  record(event: LocalEvent, toast?: string): void;
  undo(eventId: string): void;
  setCount(productId: string, qty: number | null): void;
  clearCounts(): void;
  setOnline(online: boolean): void;
  showToast(message: string, undoEventId?: string): void;
  dismissToast(): void;
  resetDemo(): void;
}

const StoreContext = createContext<Store | null>(null);

let seedCache: SeedRows | null = null;
const seedRows = () => (seedCache ??= generateSeed());

function allMemberships(rows: SeedRows): Membership[] {
  const tenants = new Map(rows.tenants.map((t) => [t.id!, t]));
  const users = new Map(rows.users.map((u) => [u.id!, u]));
  return rows.memberships
    .map((m) => ({
      tenantId: m.tenantId,
      tenantName: tenants.get(m.tenantId)!.name,
      accentColor: tenants.get(m.tenantId)!.accentColor ?? "#0E6B61",
      businessType: tenants.get(m.tenantId)!.businessType as Membership["businessType"],
      userId: m.userId,
      userName: users.get(m.userId)!.name,
      role: m.role as Role,
    }))
    .filter((m) => m.role !== "viewer");
}

function defaults(memberships: Membership[]): Persisted {
  // Rina at Kafe Teduh: the warehouse persona the phone is built for.
  const first = memberships.find((m) => m.role === "warehouse_staff") ?? memberships[0]!;
  return { tenantId: first.tenantId, userId: first.userId, events: [], pending: [], online: true, counts: {} };
}

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const base = useMemo(seedRows, []);
  const memberships = useMemo(() => allMemberships(base), [base]);
  const [state, setState] = useState<Persisted | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as Persisted) : null;
        const valid = saved && memberships.some((m) => m.tenantId === saved.tenantId && m.userId === saved.userId);
        setState(valid ? saved : defaults(memberships));
      })
      .catch(() => setState(defaults(memberships)));
  }, [memberships]);

  useEffect(() => {
    if (state) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  // Pretend upload: while online, queued events leave the phone after a beat.
  useEffect(() => {
    if (!state?.online || state.pending.length === 0) return;
    const timer = setTimeout(() => setState((s) => (s ? { ...s, pending: [] } : s)), 1200);
    return () => clearTimeout(timer);
  }, [state?.online, state?.pending.length]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string, undoEventId?: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: localId("toast"), message, ...(undoEventId ? { undoEventId } : {}) });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  const merged = useMemo(() => (state ? applyEvents(base, state.events) : base), [base, state?.events]);
  const rows = useMemo(() => (state ? sliceTenant(merged, state.tenantId) : merged), [merged, state?.tenantId]);
  const view = useMemo(
    () => buildView(rows, DEMO_TODAY, state ? snoozesFor(state.events, state.tenantId) : new Map()),
    [rows, state?.events, state?.tenantId],
  );

  const record = useCallback(
    (event: LocalEvent, message?: string) => {
      setState((s) => (s ? { ...s, events: [...s.events, event], pending: [...s.pending, event.id] } : s));
      if (message) showToast(message, event.kind === "movement" || event.kind === "snooze" || event.kind === "order" ? event.id : undefined);
    },
    [showToast],
  );

  const undo = useCallback(
    (eventId: string) => {
      setState((s) => {
        if (!s) return s;
        const target = s.events.find((e) => e.id === eventId);
        if (!target) return s;
        // Snoozes are a preference, not a record: drop them. Stock and orders
        // stay in the history and get a counter-entry instead.
        if (target.kind === "snooze") return { ...s, events: s.events.filter((e) => e.id !== eventId) };
        let counter: LocalEvent | null = null;
        if (target.kind === "movement") {
          counter = {
            kind: "movement",
            id: localId("mv"),
            tenantId: target.tenantId,
            userId: s.userId,
            at: demoNow(),
            type: "reversal",
            reference: `Pembatalan ${target.reference}`,
            reversesId: target.id,
            lines: target.lines.map((l) => ({ ...l, qtyDelta: -l.qtyDelta })),
            newBatches: [],
            ...(target.purchaseOrderId && target.receivedLines
              ? { purchaseOrderId: target.purchaseOrderId, receivedLines: target.receivedLines.map((r) => ({ ...r, qty: -r.qty })) }
              : {}),
          } satisfies MovementEvent;
        } else if (target.kind === "order") {
          counter = { kind: "cancel_order", id: localId("po-cancel"), tenantId: target.tenantId, at: demoNow(), purchaseOrderId: target.id };
        }
        if (!counter) return s;
        return { ...s, events: [...s.events, counter], pending: [...s.pending, counter.id] };
      });
      setToast(null);
    },
    [],
  );

  const value = useMemo<Store | null>(() => {
    if (!state) return null;
    const me = memberships.find((m) => m.tenantId === state.tenantId && m.userId === state.userId)!;
    return {
      today: DEMO_TODAY,
      me,
      memberships,
      rows,
      view,
      events: state.events,
      online: state.online,
      pending: state.pending.length,
      counts: state.counts[state.tenantId] ?? {},
      toast,
      switchTo: (m) => setState((s) => (s ? { ...s, tenantId: m.tenantId, userId: m.userId } : s)),
      record,
      undo,
      setCount: (productId, qty) =>
        setState((s) => {
          if (!s) return s;
          const current = { ...(s.counts[s.tenantId] ?? {}) };
          if (qty === null) delete current[productId];
          else current[productId] = Math.max(0, qty);
          return { ...s, counts: { ...s.counts, [s.tenantId]: current } };
        }),
      clearCounts: () => setState((s) => (s ? { ...s, counts: { ...s.counts, [s.tenantId]: {} } } : s)),
      setOnline: (online) => setState((s) => (s ? { ...s, online } : s)),
      showToast,
      dismissToast,
      resetDemo: () => {
        setState((s) => ({ ...defaults(memberships), ...(s ? { tenantId: s.tenantId, userId: s.userId } : {}) }));
        showToast("Data demo kembali ke awal.");
      },
    };
  }, [state, memberships, rows, view, toast, record, undo, showToast, dismissToast]);

  if (!value) return <>{fallback}</>;
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore dipakai di luar StoreProvider");
  return store;
}
