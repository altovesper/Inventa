import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// Translation of docs/ERD.md. Every tenant-owned table carries tenant_id,
// and child rows reference parents through (tenant_id, id) so a row can
// never point at another tenant's data even if application code is wrong.

const id = () => uuid("id").primaryKey();
const tenantId = () =>
  uuid("tenant_id")
    .notNull()
    .references(() => tenants.id);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const qty = (name: string) => numeric(name, { precision: 14, scale: 3, mode: "number" });
const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: "number" });

/** FK on (tenant_id, <column>) -> parent (tenant_id, id). */
function tenantFk(
  name: string,
  t: { tenantId: AnyPgColumn },
  column: AnyPgColumn,
  parent: { tenantId: AnyPgColumn; id: AnyPgColumn },
) {
  return foreignKey({ name, columns: [t.tenantId, column], foreignColumns: [parent.tenantId, parent.id] });
}

export const businessType = pgEnum("business_type", ["grocery", "cafe", "pharmacy"]);
export const costingMethod = pgEnum("costing_method", ["moving_average", "fifo"]);
export const memberRole = pgEnum("member_role", ["owner", "manager", "warehouse_staff", "viewer"]);
export const memberStatus = pgEnum("member_status", ["invited", "active", "removed"]);
export const movementType = pgEnum("movement_type", ["receipt", "issue", "adjustment", "transfer", "stocktake", "reversal"]);
export const issueReason = pgEnum("issue_reason", ["sale", "usage", "damaged", "expired"]);
export const stocktakeStatus = pgEnum("stocktake_status", ["counting", "in_review", "approved", "cancelled"]);
export const stocktakeScope = pgEnum("stocktake_scope", ["full", "category", "cycle"]);
export const confidence = pgEnum("forecast_confidence", ["low", "medium", "high"]);
export const poStatus = pgEnum("purchase_order_status", ["draft", "sent", "partially_received", "received", "cancelled"]);
export const poChannel = pgEnum("purchase_order_channel", ["whatsapp", "manual"]);
export const inboundStatus = pgEnum("inbound_document_status", ["uploaded", "parsed", "in_review", "posted", "rejected"]);
export const matchStatus = pgEnum("match_status", ["auto", "confirmed", "manual", "ignored"]);
export const testResult = pgEnum("isolation_test_result", ["pass", "fail"]);

export const tenants = pgTable("tenants", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  businessType: businessType("business_type").notNull(),
  currency: text("currency").notNull().default("IDR"),
  accentColor: text("accent_color").notNull(),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  costingMethod: costingMethod("costing_method").notNull().default("moving_average"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    tenantId: tenantId(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: memberRole("role").notNull(),
    status: memberStatus("status").notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("memberships_tenant_user").on(t.tenantId, t.userId)],
);

export const warehouses = pgTable(
  "warehouses",
  {
    id: id(),
    tenantId: tenantId(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [unique("warehouses_tenant_id").on(t.tenantId, t.id), unique("warehouses_tenant_code").on(t.tenantId, t.code)],
);

export const categories = pgTable(
  "categories",
  {
    id: id(),
    tenantId: tenantId(),
    parentId: uuid("parent_id"),
    name: text("name").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [unique("categories_tenant_id").on(t.tenantId, t.id), tenantFk("categories_parent_fk", t, t.parentId, t)],
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: id(),
    tenantId: tenantId(),
    name: text("name").notNull(),
    contactName: text("contact_name"),
    whatsappPhone: text("whatsapp_phone"),
    leadTimeDays: integer("lead_time_days").notNull().default(2),
    orderDays: text("order_days").array().notNull().default(sql`'{}'::text[]`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [unique("suppliers_tenant_id").on(t.tenantId, t.id)],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    tenantId: tenantId(),
    categoryId: uuid("category_id").notNull(),
    supplierId: uuid("supplier_id"),
    sku: text("sku").notNull(),
    barcode: text("barcode"),
    name: text("name").notNull(),
    baseUnit: text("base_unit").notNull(),
    trackBatches: boolean("track_batches").notNull().default(false),
    trackExpiry: boolean("track_expiry").notNull().default(false),
    minStock: qty("min_stock").notNull().default(0),
    safetyDays: integer("safety_days").notNull().default(3),
    leadTimeDays: integer("lead_time_days"),
    sellPrice: money("sell_price").notNull(),
    photoUrl: text("photo_url"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    unique("products_tenant_id").on(t.tenantId, t.id),
    unique("products_tenant_sku").on(t.tenantId, t.sku),
    unique("products_tenant_barcode").on(t.tenantId, t.barcode),
    tenantFk("products_category_fk", t, t.categoryId, categories),
    tenantFk("products_supplier_fk", t, t.supplierId, suppliers),
  ],
);

export const productUnits = pgTable(
  "product_units",
  {
    id: id(),
    tenantId: tenantId(),
    productId: uuid("product_id").notNull(),
    unit: text("unit").notNull(),
    factor: qty("factor").notNull(),
    barcode: text("barcode"),
    isPurchaseUnit: boolean("is_purchase_unit").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    unique("product_units_tenant_product_unit").on(t.tenantId, t.productId, t.unit),
    tenantFk("product_units_product_fk", t, t.productId, products),
  ],
);

export const batches = pgTable(
  "batches",
  {
    id: id(),
    tenantId: tenantId(),
    productId: uuid("product_id").notNull(),
    batchNo: text("batch_no").notNull(),
    expiresOn: date("expires_on", { mode: "string" }),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("batches_tenant_id").on(t.tenantId, t.id),
    unique("batches_tenant_product_no").on(t.tenantId, t.productId, t.batchNo),
    tenantFk("batches_product_fk", t, t.productId, products),
  ],
);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: id(),
    tenantId: tenantId(),
    supplierId: uuid("supplier_id").notNull(),
    number: text("number").notNull(),
    status: poStatus("status").notNull().default("draft"),
    channel: poChannel("channel").notNull().default("whatsapp"),
    messageText: text("message_text"),
    expectedOn: date("expected_on", { mode: "string" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("purchase_orders_tenant_id").on(t.tenantId, t.id),
    unique("purchase_orders_tenant_number").on(t.tenantId, t.number),
    tenantFk("purchase_orders_supplier_fk", t, t.supplierId, suppliers),
  ],
);

export const purchaseOrderLines = pgTable(
  "purchase_order_lines",
  {
    id: id(),
    tenantId: tenantId(),
    purchaseOrderId: uuid("purchase_order_id").notNull(),
    productId: uuid("product_id").notNull(),
    qtyOrdered: qty("qty_ordered").notNull(),
    unit: text("unit").notNull(),
    unitFactor: qty("unit_factor").notNull().default(1),
    qtyReceived: qty("qty_received").notNull().default(0),
    unitCostEstimate: money("unit_cost_estimate"),
    createdAt: createdAt(),
  },
  (t) => [
    tenantFk("purchase_order_lines_order_fk", t, t.purchaseOrderId, purchaseOrders),
    tenantFk("purchase_order_lines_product_fk", t, t.productId, products),
  ],
);

export const movements = pgTable(
  "movements",
  {
    id: id(),
    tenantId: tenantId(),
    type: movementType("type").notNull(),
    issueReason: issueReason("issue_reason"),
    reference: text("reference"),
    supplierId: uuid("supplier_id"),
    purchaseOrderId: uuid("purchase_order_id"),
    reversesId: uuid("reverses_id"),
    note: text("note"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("movements_tenant_id").on(t.tenantId, t.id),
    // A movement can be reversed at most once.
    unique("movements_reverses_once").on(t.reversesId),
    tenantFk("movements_supplier_fk", t, t.supplierId, suppliers),
    tenantFk("movements_order_fk", t, t.purchaseOrderId, purchaseOrders),
    tenantFk("movements_reverses_fk", t, t.reversesId, t),
    index("movements_tenant_occurred").on(t.tenantId, t.occurredAt),
  ],
);

export const movementLines = pgTable(
  "movement_lines",
  {
    id: id(),
    tenantId: tenantId(),
    movementId: uuid("movement_id").notNull(),
    productId: uuid("product_id").notNull(),
    batchId: uuid("batch_id"),
    warehouseId: uuid("warehouse_id").notNull(),
    qtyDelta: qty("qty_delta").notNull(),
    unitCost: money("unit_cost").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    tenantFk("movement_lines_movement_fk", t, t.movementId, movements),
    tenantFk("movement_lines_product_fk", t, t.productId, products),
    tenantFk("movement_lines_batch_fk", t, t.batchId, batches),
    tenantFk("movement_lines_warehouse_fk", t, t.warehouseId, warehouses),
    index("movement_lines_tenant_product").on(t.tenantId, t.productId),
  ],
);

export const stocktakes = pgTable(
  "stocktakes",
  {
    id: id(),
    tenantId: tenantId(),
    warehouseId: uuid("warehouse_id").notNull(),
    status: stocktakeStatus("status").notNull().default("counting"),
    scope: stocktakeScope("scope").notNull().default("full"),
    startedBy: uuid("started_by")
      .notNull()
      .references(() => users.id),
    approvedBy: uuid("approved_by").references(() => users.id),
    postedMovementId: uuid("posted_movement_id"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("stocktakes_tenant_id").on(t.tenantId, t.id),
    tenantFk("stocktakes_warehouse_fk", t, t.warehouseId, warehouses),
    tenantFk("stocktakes_movement_fk", t, t.postedMovementId, movements),
  ],
);

export const stocktakeLines = pgTable(
  "stocktake_lines",
  {
    id: id(),
    tenantId: tenantId(),
    stocktakeId: uuid("stocktake_id").notNull(),
    productId: uuid("product_id").notNull(),
    batchId: uuid("batch_id"),
    systemQty: qty("system_qty").notNull(),
    countedQty: qty("counted_qty"),
    countedBy: uuid("counted_by").references(() => users.id),
    countedAt: timestamp("counted_at", { withTimezone: true }),
    capturedOffline: boolean("captured_offline").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk("stocktake_lines_stocktake_fk", t, t.stocktakeId, stocktakes),
    tenantFk("stocktake_lines_product_fk", t, t.productId, products),
    tenantFk("stocktake_lines_batch_fk", t, t.batchId, batches),
  ],
);

export const forecastSnapshots = pgTable(
  "forecast_snapshots",
  {
    id: id(),
    tenantId: tenantId(),
    productId: uuid("product_id").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull(),
    method: text("method").notNull(),
    windowDays: integer("window_days").notNull(),
    avgDailyDemand: qty("avg_daily_demand").notNull(),
    onHand: qty("on_hand").notNull(),
    daysLeft: numeric("days_left", { precision: 8, scale: 1, mode: "number" }),
    stockoutOn: date("stockout_on", { mode: "string" }),
    reorderBy: date("reorder_by", { mode: "string" }),
    suggestedQty: qty("suggested_qty").notNull(),
    confidence: confidence("confidence").notNull(),
    createdAt: createdAt(),
  },
  (t) => [tenantFk("forecast_snapshots_product_fk", t, t.productId, products)],
);

export const inboundDocuments = pgTable(
  "inbound_documents",
  {
    id: id(),
    tenantId: tenantId(),
    supplierId: uuid("supplier_id"),
    purchaseOrderId: uuid("purchase_order_id"),
    status: inboundStatus("status").notNull().default("uploaded"),
    parser: text("parser").notNull().default("sample"),
    imageUrl: text("image_url"),
    invoiceNumber: text("invoice_number"),
    invoiceDate: date("invoice_date", { mode: "string" }),
    total: money("total"),
    postedMovementId: uuid("posted_movement_id"),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("inbound_documents_tenant_id").on(t.tenantId, t.id),
    tenantFk("inbound_documents_supplier_fk", t, t.supplierId, suppliers),
    tenantFk("inbound_documents_order_fk", t, t.purchaseOrderId, purchaseOrders),
    tenantFk("inbound_documents_movement_fk", t, t.postedMovementId, movements),
  ],
);

export const inboundDocumentLines = pgTable(
  "inbound_document_lines",
  {
    id: id(),
    tenantId: tenantId(),
    inboundDocumentId: uuid("inbound_document_id").notNull(),
    rawText: text("raw_text").notNull(),
    qty: qty("qty"),
    unit: text("unit"),
    unitPrice: money("unit_price"),
    productId: uuid("product_id"),
    matchConfidence: numeric("match_confidence", { precision: 4, scale: 3, mode: "number" }),
    matchStatus: matchStatus("match_status").notNull().default("auto"),
    createdAt: createdAt(),
  },
  (t) => [
    tenantFk("inbound_document_lines_document_fk", t, t.inboundDocumentId, inboundDocuments),
    tenantFk("inbound_document_lines_product_fk", t, t.productId, products),
  ],
);

export const taskSnoozes = pgTable(
  "task_snoozes",
  {
    id: id(),
    tenantId: tenantId(),
    taskKey: text("task_key").notNull(),
    snoozedUntil: date("snoozed_until", { mode: "string" }).notNull(),
    snoozedBy: uuid("snoozed_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [unique("task_snoozes_tenant_key").on(t.tenantId, t.taskKey)],
);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  tenantId: tenantId(),
  actorId: uuid("actor_id")
    .notNull()
    .references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: uuid("entity_id"),
  diff: jsonb("diff"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const isolationTestRuns = pgTable("isolation_test_runs", {
  id: id(),
  runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
  trigger: text("trigger").notNull(),
  passed: integer("passed").notNull(),
  failed: integer("failed").notNull(),
});

export const isolationTestResults = pgTable("isolation_test_results", {
  id: id(),
  runId: uuid("run_id")
    .notNull()
    .references(() => isolationTestRuns.id),
  testName: text("test_name").notNull(),
  sql: text("sql").notNull(),
  actingTenantId: uuid("acting_tenant_id").notNull(),
  targetTenantId: uuid("target_tenant_id").notNull(),
  rowsVisible: integer("rows_visible").notNull(),
  result: testResult("result").notNull(),
  detail: text("detail"),
});

/** Tables protected by tenant RLS, in dependency order. */
export const tenantTables = [
  "memberships",
  "warehouses",
  "categories",
  "suppliers",
  "products",
  "product_units",
  "batches",
  "purchase_orders",
  "purchase_order_lines",
  "movements",
  "movement_lines",
  "stocktakes",
  "stocktake_lines",
  "forecast_snapshots",
  "inbound_documents",
  "inbound_document_lines",
  "task_snoozes",
  "audit_logs",
] as const;
