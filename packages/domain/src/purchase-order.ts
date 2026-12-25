import { type IsoDate, addDays } from "./dates";
import { formatDate, formatNumber } from "./format";
import type { ReorderTask, TaskProduct } from "./tasks";

export interface Supplier {
  id: string;
  name: string;
  contactName: string | null;
  /** E.164, e.g. +6281234567890. */
  whatsappPhone: string | null;
  leadTimeDays: number;
}

export interface DraftLine {
  productId: string;
  name: string;
  sku: string;
  /** Quantity in the unit the supplier sells in. */
  qty: number;
  unit: string;
  /** Same quantity in the product's base unit, for posting the receipt. */
  baseQty: number;
}

export interface PurchaseOrderDraft {
  supplierId: string;
  supplierName: string;
  lines: DraftLine[];
  expectedOn: IsoDate;
  /** Sum of the reorder tasks' impact; the draft with most at stake goes first. */
  impact: number;
}

/** One draft per supplier from today's reorder tasks. */
export function draftsFromTasks(
  tasks: readonly ReorderTask[],
  products: readonly TaskProduct[],
  suppliers: readonly Supplier[],
  today: IsoDate,
): { drafts: PurchaseOrderDraft[]; withoutSupplier: ReorderTask[] } {
  const productById = new Map(products.map((p) => [p.id, p]));
  const supplierById = new Map(suppliers.map((s) => [s.id, s]));
  const drafts = new Map<string, PurchaseOrderDraft>();
  const withoutSupplier: ReorderTask[] = [];

  for (const t of tasks) {
    const product = productById.get(t.productId);
    const supplier = t.supplierId ? supplierById.get(t.supplierId) : undefined;
    if (!product || !supplier) {
      withoutSupplier.push(t);
      continue;
    }
    const draft =
      drafts.get(supplier.id) ??
      drafts
        .set(supplier.id, {
          supplierId: supplier.id,
          supplierName: supplier.name,
          lines: [],
          expectedOn: addDays(today, supplier.leadTimeDays),
          impact: 0,
        })
        .get(supplier.id)!;

    const unit = product.orderUnit && product.orderUnit.factor > 1 ? product.orderUnit : null;
    draft.lines.push({
      productId: product.id,
      name: product.name,
      sku: product.sku,
      qty: unit ? Math.ceil(t.suggestedQty / unit.factor) : t.suggestedQty,
      unit: unit ? unit.unit : product.baseUnit,
      baseQty: unit ? Math.ceil(t.suggestedQty / unit.factor) * unit.factor : t.suggestedQty,
    });
    draft.impact += t.impact;
  }

  for (const d of drafts.values()) d.lines.sort((a, b) => a.name.localeCompare(b.name, "id"));
  return {
    drafts: [...drafts.values()].sort((a, b) => b.impact - a.impact || a.supplierName.localeCompare(b.supplierName, "id")),
    withoutSupplier,
  };
}

/** The message a shop owner would type by hand, written for them. */
export function whatsappMessage(
  draft: Pick<PurchaseOrderDraft, "lines" | "expectedOn">,
  ctx: { businessName: string; orderNumber: string; contactName: string | null; senderName: string },
): string {
  // Written the way an owner texts a supplier: who is asking, the list in
  // the supplier's units, the date, and a polite ask to flag changes. Store
  // SKUs are left out because the supplier does not know them.
  const hello = ctx.contactName ? `Halo ${ctx.contactName},` : "Halo,";
  const lines = draft.lines.map((l, i) => `${i + 1}. ${l.name}, ${formatNumber(l.qty)} ${l.unit}`);
  return [
    `${hello} saya ${ctx.senderName} dari ${ctx.businessName}.`,
    `Mau pesan untuk ${ctx.orderNumber}:`,
    "",
    ...lines,
    "",
    `Bisa dikirim paling lambat ${formatDate(draft.expectedOn, { weekday: true })}?`,
    "Kalau ada yang kosong atau harganya berubah, tolong kabari dulu ya. Terima kasih.",
  ].join("\n");
}

/** wa.me link that opens WhatsApp with the message filled in. Nothing is sent automatically. */
export function whatsappLink(phoneE164: string, message: string): string {
  const digits = phoneE164.replace(/\D/g, "");
  if (digits.length < 9) throw new RangeError("Nomor WhatsApp pemasok tidak valid");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** PO-2026-0042 */
export function orderNumber(year: number, sequence: number): string {
  return `PO-${year}-${String(sequence).padStart(4, "0")}`;
}
