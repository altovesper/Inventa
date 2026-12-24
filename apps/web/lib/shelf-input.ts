import type { TodayView } from "@inventa/db";
import type { ShelfProduct, ShelfTask } from "./shelf";

/** The slice of the Hari ini view the shelf scene needs. */
export function shelfInput(view: Pick<TodayView, "products" | "tasks">): { products: ShelfProduct[]; tasks: ShelfTask[] } {
  return {
    products: view.products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      categoryName: p.categoryName,
      onHand: p.onHand,
      daysLeft: p.forecast.daysLeft,
      sellPrice: p.sellPrice,
    })),
    tasks: view.tasks.map((t, i) => ({
      key: t.key,
      kind: t.kind,
      productId: t.productId,
      rank: i + 1,
      title: t.title,
      impact: t.impact,
      dueOn: t.dueOn,
      batchNo: t.kind === "expiry" ? t.batchNo : undefined,
      expired: t.kind === "expiry" ? t.expired : undefined,
    })),
  };
}
