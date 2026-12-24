import type { TaskKind } from "@inventa/domain";

// Turns stock rows into things standing on a stockroom shelf. Pure, so the
// landing page (built on the server) and the app (in the browser) draw the
// same shelf from the same numbers.

export type Shape = "carton" | "sack" | "burlap" | "pouch" | "bottle" | "jar" | "tray" | "loaf" | "cups" | "jug" | "gallon" | "ice" | "medbox" | "vial";

export interface ShelfProduct {
  id: string;
  sku: string;
  name: string;
  categoryName: string;
  onHand: number;
  daysLeft: number | null;
  sellPrice: number;
}

export interface ShelfTask {
  key: string;
  kind: TaskKind;
  productId: string;
  /** 1-based place in the Rupiah ranking. */
  rank: number;
  title: string;
  impact: number;
  dueOn: string;
  batchNo?: string;
  expired?: boolean;
}

export interface ShelfItem {
  id: string;
  shape: Shape;
  /** Marker writing on the goods. */
  label: string;
  /** Colour hint for bottles, jars, medicine bands. */
  tint?: string;
  /** Indonesian drug class mark on medicine boxes. */
  drugClass?: "bebas" | "keras";
  /** 0 = empty, 1 = three weeks or more on the shelf. */
  fill: number;
  empty: boolean;
  tasks: ShelfTask[];
  width: number;
  price: number;
}

interface Art {
  label: string;
  shape: Shape;
  tint?: string;
  drugClass?: "bebas" | "keras";
}

// Written by hand per SKU: what someone would scrawl on the carton.
const ART: Record<string, Art> = {
  "MIE-GRG-85": { label: "MI GORENG", shape: "carton" },
  "BRS-PW-5": { label: "BERAS 5", shape: "sack", tint: "#2e5aa8" },
  "MYK-2L": { label: "MINYAK", shape: "pouch" },
  "GLA-1K": { label: "GULA 1kg", shape: "carton" },
  "TLR-1K": { label: "TELUR", shape: "tray" },
  "KCP-520": { label: "KECAP", shape: "bottle", tint: "#2a1710" },
  "TRG-1K": { label: "TERIGU", shape: "carton" },
  "GRM-250": { label: "GARAM", shape: "carton" },
  "TEH-25": { label: "TEH CELUP", shape: "carton" },
  "KPI-165": { label: "KOPI", shape: "carton" },
  "AIR-600": { label: "AIR 600", shape: "carton" },
  "SKM-370": { label: "SKM", shape: "carton" },
  "UHT-1L": { label: "UHT 1L", shape: "carton" },
  "MRG-200": { label: "MARGARIN", shape: "carton" },
  "SRD-155": { label: "SARDEN", shape: "carton" },
  "BSK-300": { label: "BISKUIT", shape: "carton" },
  "SMB-340": { label: "SAMBAL", shape: "bottle", tint: "#a3241a" },
  "RTI-TWR": { label: "ROTI", shape: "loaf" },
  "SBN-85": { label: "SABUN", shape: "carton" },
  "DTJ-800": { label: "DETERJEN", shape: "carton" },
  "PSG-190": { label: "ODOL", shape: "carton" },
  "TSU-250": { label: "TISU", shape: "carton" },

  "KPI-ARB-GY": { label: "GAYO", shape: "burlap" },
  "KPI-RBS-TM": { label: "ROBUSTA", shape: "burlap" },
  "TEH-HTM": { label: "TEH", shape: "jar", tint: "#5a2f18" },
  "MTC-BBK": { label: "MATCHA", shape: "jar", tint: "#5f8a2e" },
  "SSU-SGR": { label: "SUSU", shape: "jug" },
  "WHP-1L": { label: "WHIP", shape: "carton" },
  "GLA-ARN": { label: "AREN", shape: "bottle", tint: "#6b3a12" },
  "SRP-VNL": { label: "VANILA", shape: "bottle", tint: "#c9a24a" },
  "CKL-BBK": { label: "COKLAT", shape: "jar", tint: "#3b2215" },
  "CUP-16": { label: "GELAS 16", shape: "cups" },
  "CRS-BKU": { label: "CROISSANT", shape: "carton" },
  "ES-10K": { label: "ES BATU", shape: "ice" },
  "AIR-GLN": { label: "GALON", shape: "gallon" },

  "OBT-PCT-500": { label: "PARASET", shape: "medbox", tint: "#2c7a5a", drugClass: "bebas" },
  "OBK-AMX-500": { label: "AMOKSI", shape: "medbox", tint: "#b2421c", drugClass: "keras" },
  "OBK-IBU-400": { label: "IBUPROF", shape: "medbox", tint: "#3c4c66", drugClass: "keras" },
  "OBK-CTZ-10": { label: "CETIRIZ", shape: "medbox", tint: "#6a4c8c", drugClass: "keras" },
  "VIT-C-500": { label: "VIT C", shape: "medbox", tint: "#e08a1e", drugClass: "bebas" },
  "OBT-BTK-100": { label: "OBH", shape: "vial", tint: "#8a4a14" },
  "OBT-ANT": { label: "ANTASIDA", shape: "medbox", tint: "#1f8f81", drugClass: "bebas" },
  "OBT-ORL": { label: "ORALIT", shape: "medbox", tint: "#2e5aa8", drugClass: "bebas" },
  "PRW-MKP-60": { label: "KAYU PTH", shape: "vial", tint: "#4f8a3a" },
  "OBT-TTM-15": { label: "TTS MATA", shape: "vial", tint: "#e9eef0" },
  "OBT-SLP-10": { label: "SALEP", shape: "medbox", tint: "#b8862b", drugClass: "bebas" },
  "ALK-PLS-10": { label: "PLESTER", shape: "medbox", tint: "#c26a4a" },
  "ALK-KSA-16": { label: "KASA", shape: "medbox", tint: "#7aa0c4" },
  "ALK-ALK-100": { label: "ALKOHOL", shape: "vial", tint: "#dfe7ea" },
  "ALK-MSK-50": { label: "MASKER", shape: "medbox", tint: "#4a86b8" },
  "ALK-TRM": { label: "TERMO", shape: "medbox", tint: "#5d6b73" },
};

export const SHAPE_WIDTH: Record<Shape, number> = {
  carton: 118, sack: 118, burlap: 122, pouch: 128, bottle: 112, jar: 108, tray: 112, loaf: 120,
  cups: 118, jug: 104, gallon: 76, ice: 112, medbox: 116, vial: 104,
};

/** Three weeks of stock fills a slot; nothing left leaves it empty. */
export function fillFor(p: Pick<ShelfProduct, "onHand" | "daysLeft">): number {
  if (p.onHand <= 0) return 0;
  if (p.daysLeft === null) return 0.7;
  return Math.max(0.08, Math.min(1, p.daysLeft / 21));
}

export function shelfItems(products: ShelfProduct[], tasks: ShelfTask[]): ShelfItem[] {
  const byProduct = new Map<string, ShelfTask[]>();
  for (const t of tasks) byProduct.set(t.productId, [...(byProduct.get(t.productId) ?? []), t]);
  return [...products]
    .sort((a, b) => a.categoryName.localeCompare(b.categoryName, "id") || a.name.localeCompare(b.name, "id"))
    .map((p) => {
      const art = ART[p.sku] ?? { label: p.name.split(" ")[0]!.toUpperCase(), shape: "carton" as const };
      const fill = fillFor(p);
      return {
        id: p.id,
        shape: art.shape,
        label: art.label,
        tint: art.tint,
        drugClass: art.drugClass,
        fill,
        empty: fill === 0,
        tasks: (byProduct.get(p.id) ?? []).sort((a, b) => a.rank - b.rank),
        width: fill === 0 ? 132 : SHAPE_WIDTH[art.shape],
        price: p.sellPrice,
      };
    });
}

export interface PlacedItem extends ShelfItem {
  x: number;
  shelf: number;
}

/**
 * Lays items left to right across `shelves` boards. Goods with a task are
 * kept; others drop off the end when the room runs out, so the shelf never
 * hides the thing you have to deal with.
 */
export function layoutShelves(items: ShelfItem[], width: number, shelves: number, opts: { start?: number; end?: number; gap?: number; posts?: number[] } = {}) {
  const start = opts.start ?? 56;
  const end = width - (opts.end ?? 40);
  const gap = opts.gap ?? 14;
  const room = (end - start) * shelves;
  const total = (list: ShelfItem[]) => list.reduce((s, i) => s + i.width + gap, 0);

  let kept = [...items];
  while (total(kept) > room - 30 * shelves && kept.some((i) => i.tasks.length === 0)) {
    const drop = kept.findLastIndex((i) => i.tasks.length === 0);
    kept.splice(drop, 1);
  }
  // Upper board gets the goods with tasks first, in shelf order, so tags hang in view.
  if (shelves > 1) kept = [...kept.filter((i) => i.tasks.length > 0), ...kept.filter((i) => i.tasks.length === 0)];

  // First fit per board: the next item that still fits goes in, so a board
  // never ends with a gap a smaller carton could have filled.
  const posts = opts.posts ?? [];
  const clear = (x: number, w: number) => {
    let nx = x;
    for (const p of posts) if (nx < p + 30 && nx + w > p - 4) nx = p + 32;
    return nx;
  };
  const placed: PlacedItem[] = [];
  const queue = [...kept];
  for (let shelf = 0; shelf < shelves && queue.length > 0; shelf++) {
    let x = start;
    for (let i = 0; i < queue.length; ) {
      const item = queue[i]!;
      const nx = clear(x, item.width);
      if (nx + item.width <= end) {
        placed.push({ ...item, x: nx, shelf });
        x = nx + item.width + gap;
        queue.splice(i, 1);
      } else i++;
    }
  }
  return placed;
}
