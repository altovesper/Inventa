"use client";

import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { type PlacedItem, type ShelfItem, type ShelfProduct, type ShelfTask, layoutShelves, shelfItems } from "@/lib/shelf";

// The stockroom shelf every Inventa screen opens on: slotted angle-iron
// racking, goods drawn from the live stock numbers, a work lamp over the
// thing that matters most. Flat shapes with ink outlines and hard shadows,
// no blur, so it stays crisp at any size.

const INK = "#241b13";
const STEEL = "#71857c";
const STEEL_DARK = "#566861";
const STEEL_TOP = "#98aaa2";
const SLOT = "#26312d";
const KRAFT = "#c99459";
const KRAFT_TOP = "#dcb27c";
const KRAFT_SIDE = "#a8743f";
const PRICE = "#f2c94c";
const RUST = "#b2421c";
const TAG = "#f1e3bf";
const TAG_EDGE = "#b89a5c";
const D = 10;
const DY = 7;

type Variant = "hero" | "strip";

const CONFIG: Record<Variant, { height: number; headroom: number; boards: number[]; k: number; posts: number }> = {
  hero: { height: 456, headroom: 150, boards: [150, 420], k: 1.12, posts: 600 },
  strip: { height: 138, headroom: 104, boards: [104], k: 0.7, posts: 640 },
};

export interface ShelfSceneProps {
  variant: Variant;
  products: ShelfProduct[];
  tasks: ShelfTask[];
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  label: string;
  className?: string;
}

export function ShelfScene({ variant, products, tasks, selectedKey, onSelect, label, className }: ShelfSceneProps) {
  const cfg = CONFIG[variant];
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1440);
  const [hover, setHover] = useState<string | null>(null);
  const uid = useId().replace(/:/g, "");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      // Past 1800 px the scene scales up instead of growing emptier.
      const w = Math.round(Math.min(1800, Math.max(960, entry!.contentRect.width)));
      setWidth((prev) => (Math.abs(prev - w) > 4 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const items = useMemo(() => shelfItems(products, tasks), [products, tasks]);
  const posts = useMemo(() => {
    const list: number[] = [];
    for (let x = 22; x < width - 10; x += cfg.posts) list.push(x);
    if (width - list[list.length - 1]! > 160) list.push(width - 40);
    return list;
  }, [width, cfg.posts]);
  const placed = useMemo(() => {
    const scaled = items.map((i) => ({ ...i, width: i.width * cfg.k }));
    return layoutShelves(scaled, width, cfg.boards.length, { start: 52, end: 30, gap: 12 * cfg.k + 4, posts });
  }, [items, width, cfg, posts]);

  const focusKey = hover ?? selectedKey ?? tasks.find((t) => t.rank === 1)?.key ?? null;
  const lit = placed.find((p) => p.tasks.some((t) => t.key === focusKey)) ?? null;
  const height = cfg.height;
  const top = cfg.boards[0]! - cfg.headroom;

  return (
    <div ref={ref} className={className}>
      <svg
        viewBox={`0 ${top} ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={label}
        className="block h-auto w-full select-none"
        shapeRendering="geometricPrecision"
      >
        <defs>
          <pattern id={`slots-${uid}`} width="18" height="19" patternUnits="userSpaceOnUse">
            <rect x="5" y="4" width="7" height="11" rx="3.5" fill={SLOT} />
          </pattern>
        </defs>
        {/* Back of the bay, a shade darker than the wall so the shelf has depth. */}
        <rect x="0" y={top} width={width} height={height} fill="#082622" opacity="0.5" />

        {cfg.boards.map((by, shelf) => (
          <g key={shelf}>
            {placed.filter((p) => p.shelf === shelf).map((p, i) => (
              <Goods key={p.id} item={p} base={by} k={cfg.k} variant={variant} order={shelf * 6 + i} onSelect={onSelect} onHover={setHover} />
            ))}
          </g>
        ))}

        {posts.map((x) => (
          <g key={x}>
            <rect x={x} y={top} width="26" height={height} fill={STEEL} />
            <rect x={x + 17} y={top} width="9" height={height} fill={STEEL_DARK} />
            <rect x={x} y={top} width="17" height={height} fill={`url(#slots-${uid})`} />
          </g>
        ))}

        {cfg.boards.map((by, shelf) => (
          <Board key={shelf} y={by} width={width} prices={placed.filter((p) => p.shelf === shelf)} k={cfg.k} />
        ))}

        {variant === "hero" ? (
          <Tags placed={placed.filter((p) => p.shelf === 0)} railY={cfg.boards[0]!} width={width} focusKey={focusKey} onHover={setHover} />
        ) : null}

        {lit && lit.shelf === 0 ? <Lamp x={lit.x + lit.width / 2} top={top} base={cfg.boards[lit.shelf]!} k={cfg.k} reach={lit.shelf === 0} /> : null}
      </svg>
    </div>
  );
}

function Board({ y, width, prices, k }: { y: number; width: number; prices: PlacedItem[]; k: number }) {
  const lip = 26 * Math.max(k, 0.85);
  return (
    <g>
      <rect x="0" y={y - 7} width={width} height="7" fill={STEEL_TOP} />
      <rect x="0" y={y} width={width} height={lip} fill={STEEL} />
      <rect x="0" y={y + lip} width={width} height="5" fill="#000" opacity="0.28" />
      {Array.from({ length: Math.floor(width / 28) }, (_, i) => (
        <rect key={i} x={14 + i * 28} y={y + 4} width="13" height="5" rx="2.5" fill={SLOT} opacity="0.85" />
      ))}
      {prices.map((p, i) => {
        if (i % 2 !== 0 && p.tasks.length === 0) return null;
        const tw = 10 + `Rp${p.price.toLocaleString("id-ID")}`.length * 6;
        return (
          <g key={p.id}>
            <rect x={p.x + p.width / 2 - tw / 2} y={y + lip - 15} width={tw} height="13" fill={PRICE} />
            <text x={p.x + p.width / 2} y={y + lip - 5.5} textAnchor="middle" className="font-mono" fontSize="9.5" fontWeight="600" fill={INK}>
              {`Rp${p.price.toLocaleString("id-ID")}`}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** A hanging work lamp with a hard-edged beam over the goods that matter now. */
function Lamp({ x, top, base, k, reach }: { x: number; top: number; base: number; k: number; reach: boolean }) {
  const shadeY = top + (reach ? 6 : 4);
  const w = 34 * Math.max(k, 0.8);
  return (
    <g className="shelf-lamp" style={{ transform: `translateX(${x}px)` }} aria-hidden>
      <line x1="0" y1={top} x2="0" y2={shadeY} stroke="#11201c" strokeWidth="2" />
      <polygon points={`${-w * 1.9},${base} ${w * 1.9},${base} ${w * 0.55},${shadeY + 14} ${-w * 0.55},${shadeY + 14}`} fill={PRICE} opacity="0.13" />
      <path d={`M${-w * 0.35} ${shadeY} h${w * 0.7} l${w * 0.3} 14 h${-w * 1.3} z`} fill="#1d2b27" stroke="#0c1714" strokeWidth="1" />
      <ellipse cx="0" cy={shadeY + 14} rx={w * 0.48} ry="3" fill="#fff3c4" />
    </g>
  );
}

function Tags({ placed, railY, width, focusKey, onHover }: { placed: PlacedItem[]; railY: number; width: number; focusKey: string | null; onHover: (k: string | null) => void }) {
  const W = 186;
  const GAP = 14;
  const entries = placed.flatMap((p) => p.tasks.map((t, j) => ({ t, cx: p.x + p.width / 2 + j * 26 })));
  entries.sort((a, b) => a.cx - b.cx);
  // One row of tags: push right to clear the neighbour, then pull back from the right edge.
  const xs = entries.map((e) => Math.max(e.cx, W / 2 + 20));
  for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i]!, xs[i - 1]! + W + GAP);
  const limit = width - W / 2 - 24;
  for (let i = xs.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i]!, i === xs.length - 1 ? limit : xs[i + 1]! - W - GAP);
  const laid = entries.map((e, i) => ({ ...e, x: xs[i]!, row: 0, rot: [-3, 2.4, -1.6, 3, -2.2, 1.4][i % 6]! }));
  return (
    <g>
      {laid.map(({ t, x, row, rot }) => {
        const drop = row === 0 ? 34 : 122;
        const y = railY + drop;
        const urgent = t.rank === 1;
        const [l1, l2] = wrap(t.title, 21);
        const on = t.key === focusKey;
        return (
          <g
            key={t.key}
            onMouseEnter={() => onHover(t.key)}
            onMouseLeave={() => onHover(null)}
            style={{ cursor: "default" }}
          >
            <path d={`M${cxOf(laid, t.key)} ${railY + 22} L${x - W / 2 + 15} ${y + 11}`} stroke="#3b2f22" strokeWidth="1.2" fill="none" />
            <g
              key={on ? "on" : "off"}
              className="shelf-tag"
              style={{ transformOrigin: `${x - W / 2 + 15}px ${y + 11}px`, rotate: `${rot}deg` }}
            >
              <path d={`M${x - W / 2 + 16} ${y} h${W - 16} v78 h${-W} v-62 z`} fill={TAG} stroke={on ? INK : TAG_EDGE} strokeWidth={on ? 1.6 : 1} />
              <circle cx={x - W / 2 + 15} cy={y + 15} r="4" fill="none" stroke={TAG_EDGE} strokeWidth="1.4" />
              <text x={x - W / 2 + 27} y={y + 32} className="font-hand" fontSize="26" fontWeight="700" fill={urgent ? RUST : INK}>
                {t.rank}
              </text>
              <text x={x - W / 2 + 50} y={y + 25} fontSize="13.5" fontWeight="700" fill={INK} className="font-sans">
                {l1}
              </text>
              {l2 ? (
                <text x={x - W / 2 + 50} y={y + 42} fontSize="13.5" fontWeight="700" fill={INK} className="font-sans">
                  {l2}
                </text>
              ) : null}
              <text x={x - W / 2 + 50} y={y + 64} fontSize="12.5" fontWeight="600" fill={urgent ? RUST : "#4c5a55"} className="font-mono">
                {rupiah(t.impact)}
              </text>
            </g>
          </g>
        );
      })}
    </g>
  );
}

function cxOf(list: { t: ShelfTask; cx: number }[], key: string) {
  return list.find((e) => e.t.key === key)?.cx ?? 0;
}

function Goods({
  item,
  base,
  k,
  variant,
  order = 0,
  onSelect,
  onHover,
}: {
  item: PlacedItem;
  base: number;
  k: number;
  variant: Variant;
  onSelect?: (key: string) => void;
  onHover: (key: string | null) => void;
  order?: number;
}) {
  const w = item.width / k;
  const first = item.tasks[0];
  const interactive = Boolean(first && onSelect);
  const expiry = item.tasks.find((t) => t.kind === "expiry");
  const recount = item.tasks.find((t) => t.kind === "recount");
  return (
    <g
      transform={`translate(${item.x} ${base}) scale(${k})`}
      onClick={interactive ? () => onSelect!(first!.key) : undefined}
      onMouseEnter={first ? () => onHover(first.key) : undefined}
      onMouseLeave={first ? () => onHover(null) : undefined}
      style={{ cursor: interactive ? "pointer" : undefined }}
    >
      {/* On the hero the goods are set on the shelf one by one as the page opens. */}
      <g className={variant === "hero" ? "goods-land" : undefined} style={variant === "hero" ? { animationDelay: `${180 + order * 80}ms` } : undefined}>
      {item.empty ? <Gap w={w} label={variant === "strip" ? `${item.label} habis` : "habis"} /> : <Shape item={item} w={w} />}
      {expiry ? <Stamp x={w - 96} y={item.shape === "carton" ? (item.fill > 0.55 ? -100 : -62) : -30} text={expiry.expired ? "LEWAT EXP" : `EXP ${ddmm(expiry.dueOn)}`} /> : null}
      {recount && !expiry ? <Sticky x={w - 40} y={-62} text="cek?" small /> : null}
      {variant === "strip" && first ? <Sticky x={2} y={-132} text={String(first.rank)} /> : null}
      {variant === "hero" && item.shelf > 0 && first ? <Sticky x={2} y={-122} text={String(first.rank)} /> : null}
      </g>
    </g>
  );
}

function Gap({ w, label }: { w: number; label: string }) {
  return (
    <g>
      <rect x="0" y="-112" width={w} height="112" fill="#000" opacity="0.18" />
      <rect x="0.75" y="-111.25" width={w - 1.5} height="110.5" fill="none" stroke={PRICE} strokeWidth="1.6" strokeDasharray="7 5" />
      <text x={w / 2} y="-50" textAnchor="middle" className="font-hand" fontSize="21" fontWeight="700" fill={PRICE}>
        {label}
      </text>
    </g>
  );
}

function Stamp({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <g transform={`rotate(-7 ${x + 42} ${y + 10})`}>
      <rect x={x} y={y} width="86" height="21" fill="#f4ead8" fillOpacity="0.55" stroke={RUST} strokeWidth="2" />
      <text x={x + 43} y={y + 14.5} textAnchor="middle" className="font-mono" fontSize="10.5" fontWeight="700" fill={RUST} letterSpacing="0.5">
        {text}
      </text>
    </g>
  );
}

function Sticky({ x, y, text, small }: { x: number; y: number; text: string; small?: boolean }) {
  const s = small ? 34 : 28;
  return (
    <g transform={`rotate(-5 ${x + s / 2} ${y + s / 2})`}>
      <rect x={x + 2} y={y + 2} width={s} height={s} fill="#000" opacity="0.22" />
      <rect x={x} y={y} width={s} height={s} fill={PRICE} />
      <text x={x + s / 2} y={y + s * 0.72} textAnchor="middle" className="font-hand" fontSize={small ? 13 : 21} fontWeight="700" fill={INK}>
        {text}
      </text>
    </g>
  );
}

/** Front, top and right faces, lit from the upper left. */
function Box({ x, b, w, h, front = KRAFT, topFace = KRAFT_TOP, side = KRAFT_SIDE, children }: { x: number; b: number; w: number; h: number; front?: string; topFace?: string; side?: string; children?: ReactNode }) {
  return (
    <g>
      <rect x={x + w + D - 2} y={b - h - DY + 6} width="7" height={h + DY - 6} fill="#000" opacity="0.22" />
      <polygon points={`${x + w},${b} ${x + w + D},${b - DY} ${x + w + D},${b - h - DY} ${x + w},${b - h}`} fill={side} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <polygon points={`${x},${b - h} ${x + D},${b - h - DY} ${x + w + D},${b - h - DY} ${x + w},${b - h}`} fill={topFace} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <rect x={x} y={b - h} width={w} height={h} fill={front} stroke={INK} strokeWidth="1.4" />
      {children}
    </g>
  );
}

function Hand({ x, y, size = 17, fill = INK, children }: { x: number; y: number; size?: number; fill?: string; children: ReactNode }) {
  return (
    <text x={x} y={y} className="font-hand" fontSize={size} fontWeight="700" fill={fill}>
      {children}
    </text>
  );
}

function Shape({ item, w }: { item: ShelfItem; w: number }) {
  const f = item.fill;
  const n = (max: number) => Math.max(1, Math.round(f * max));
  switch (item.shape) {
    case "carton": {
      const bw = w - D - 4;
      if (f > 0.55)
        return (
          <g>
            <Box x={0} b={0} w={bw} h={62}>
              <line x1="0" y1="-50" x2={bw} y2="-50" stroke={KRAFT_SIDE} strokeWidth="1.2" />
              <Hand x={9} y={-24}>{item.label}</Hand>
            </Box>
            <Box x={6} b={-62} w={bw - 12} h={52}>
              <rect x={6 + (bw - 12) / 2 - 9} y={-114} width="18" height="14" fill={KRAFT_TOP} />
            </Box>
          </g>
        );
      return (
        <Box x={0} b={0} w={bw} h={72}>
          {f < 0.3 ? (
            <g>
              <polygon points={`0,-72 -10,-92 ${bw * 0.45},-88 ${bw * 0.48},-72`} fill={KRAFT_TOP} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
              <polygon points={`${bw},-72 ${bw + 12},-94 ${bw * 0.55},-90 ${bw * 0.52},-72`} fill={KRAFT_SIDE} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
            </g>
          ) : (
            <rect x={bw / 2 - 9} y={-72} width="18" height="16" fill={KRAFT_TOP} />
          )}
          <line x1="0" y1="-58" x2={bw} y2="-58" stroke={KRAFT_SIDE} strokeWidth="1.2" />
          <Hand x={9} y={-30}>{item.label}</Hand>
          <Hand x={9} y={-12} size={12} fill="#5a4630">{f < 0.3 ? "sisa sedikit" : ""}</Hand>
        </Box>
      );
    }
    case "sack":
    case "burlap": {
      const burlap = item.shape === "burlap";
      const count = f > 0.5 ? 2 : 1;
      const sw = count === 2 ? (w - 6) / 2 + 10 : w * 0.78;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => {
            const x = i * (sw - 16);
            const h = burlap ? 84 : 78;
            return (
              <g key={i}>
                <path d={`M${x + 8} 0 q-12 ${-h / 2} 3 ${-h} l6 -8 l5 6 q${sw / 2 - 18} -6 ${sw - 26} 0 l5 -6 l6 8 q14 ${h / 2} 3 ${h} z`} fill={burlap ? "#b98c58" : "#eee6d1"} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
                {Array.from({ length: 5 }, (_, j) => (
                  <line key={j} x1={x + 6} y1={-(h / 6) * (j + 1)} x2={x + sw - 6} y2={-(h / 6) * (j + 1)} stroke={burlap ? "#9c7243" : "#d8cdb0"} strokeWidth="1" />
                ))}
                {burlap ? (
                  <text x={x + sw / 2} y={-h / 2 + 6} textAnchor="middle" className="font-mono" fontSize="12" fontWeight="700" fill="#3b2412" letterSpacing="1">
                    {i === count - 1 ? item.label : "KOPI"}
                  </text>
                ) : (
                  <g>
                    <rect x={x + 10} y={-h / 2 - 8} width={sw - 20} height="20" fill={item.tint ?? "#2e5aa8"} />
                    <text x={x + sw / 2} y={-h / 2 + 6.5} textAnchor="middle" className="font-hand" fontSize="13" fontWeight="700" fill="#fffdf8">
                      {item.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      );
    }
    case "pouch":
      return (
        <g>
          {Array.from({ length: n(4) }, (_, i) => (
            <g key={i} transform={`translate(${i * 30} 0)`}>
              <path d="M0 0 l4 -62 h24 l4 62 z" fill="#ecbb2a" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
              <rect x="9" y="-71" width="14" height="10" fill="#c03a1a" stroke={INK} strokeWidth="1" />
              <rect x="6" y="-40" width="20" height="15" fill="#fffdf8" />
              <path d="M8 -54 q8 -5 16 0" stroke="#fff6c9" strokeWidth="2" fill="none" />
            </g>
          ))}
          <Hand x={2} y={-80} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "bottle":
    case "vial": {
      const small = item.shape === "vial";
      const bh = small ? 46 : 70;
      const step = small ? 19 : 22;
      return (
        <g>
          {Array.from({ length: n(5) }, (_, i) => (
            <g key={i} transform={`translate(${i * step} 0)`}>
              <path
                d={small ? "M2 0 v-30 q0 -6 5 -8 v-6 h6 v6 q5 2 5 8 v30 z" : `M3 0 v-${bh - 24} q0 -9 6 -13 v-11 h6 v11 q6 4 6 13 v${bh - 24} z`}
                fill={item.tint ?? "#3a1f14"}
                stroke={INK}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <rect x={small ? 3 : 4} y={small ? -24 : -38} width={small ? 14 : 16} height={small ? 12 : 17} fill="#f4ead2" />
              <rect x={small ? 7 : 8.5} y={small ? -47 : -bh - 3} width={small ? 6 : 7} height="5" fill={small ? "#fffdf8" : "#b2421c"} stroke={INK} strokeWidth="0.8" />
              <line x1={small ? 5 : 6} y1={small ? -6 : -10} x2={small ? 5 : 6} y2={small ? -28 : -44} stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
            </g>
          ))}
          <Hand x={0} y={-bh - 14} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    }
    case "jar":
      return (
        <g>
          {Array.from({ length: n(3) }, (_, i) => (
            <g key={i} transform={`translate(${i * 34} 0)`}>
              <rect x="0" y="-50" width="30" height="50" rx="3" fill="#dbe7e5" fillOpacity="0.55" stroke={INK} strokeWidth="1.3" />
              <rect x="2" y="-36" width="26" height="34" rx="2" fill={item.tint ?? "#5a2f18"} />
              <rect x="-1" y="-58" width="32" height="9" fill="#2d3b37" stroke={INK} strokeWidth="1.1" />
              <rect x="5" y="-28" width="20" height="12" fill="#f4ead2" />
            </g>
          ))}
          <Hand x={0} y={-66} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "tray":
      return (
        <g>
          {Array.from({ length: n(5) }, (_, i) => (
            <g key={i} transform={`translate(0 ${-i * 13})`}>
              <rect x="0" y="-12" width={w - 8} height="12" fill="#d9c9a6" stroke={INK} strokeWidth="1.1" />
              {Array.from({ length: 6 }, (_, j) => (
                <ellipse key={j} cx={10 + j * ((w - 28) / 5)} cy={-14} rx="7" ry="6" fill="#e9d2a8" stroke={INK} strokeWidth="0.9" />
              ))}
            </g>
          ))}
          <Hand x={4} y={-n(5) * 13 - 16} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "loaf":
      return (
        <g>
          {Array.from({ length: n(3) }, (_, i) => (
            <g key={i} transform={`translate(${i * 38} 0)`}>
              <path d="M0 0 v-38 q0 -16 18 -16 q18 0 18 16 v38 z" fill="#e4b26f" stroke={INK} strokeWidth="1.3" />
              <rect x="-1" y="-30" width="38" height="14" fill="#fffdf8" fillOpacity="0.8" />
            </g>
          ))}
          <Hand x={2} y={-62} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "cups":
      return (
        <g>
          {Array.from({ length: n(4) }, (_, i) => (
            <g key={i} transform={`translate(${i * 28} 0)`}>
              {Array.from({ length: 7 }, (_, j) => (
                <path key={j} d={`M3 ${-j * 10} l-3 -13 h26 l-3 13 z`} fill="#eef3f4" stroke="#2b3a40" strokeWidth="1" />
              ))}
            </g>
          ))}
          <Hand x={2} y={-92} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "jug":
      return (
        <g>
          {Array.from({ length: n(3) }, (_, i) => (
            <g key={i} transform={`translate(${i * 34} 0)`}>
              <path d="M0 0 v-46 l6 -10 h14 l6 10 v46 z" fill="#f7f6f1" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
              <rect x="7" y="-64" width="12" height="8" fill="#2e5aa8" stroke={INK} strokeWidth="1" />
              <path d="M26 -40 q8 0 8 10 q0 10 -8 10" fill="none" stroke={INK} strokeWidth="1.3" />
              <rect x="3" y="-34" width="20" height="14" fill="#cfe0f2" />
            </g>
          ))}
          <Hand x={0} y={-74} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "gallon":
      return (
        <g>
          <path d="M2 0 v-74 q0 -12 14 -14 v-10 h20 v10 q14 2 14 14 v74 z" fill="#7fb7dc" fillOpacity="0.55" stroke={INK} strokeWidth="1.4" />
          <rect x="4" y={-72 * f} width="44" height={72 * f} fill="#4f95c6" fillOpacity="0.65" />
          <rect x="15" y="-104" width="22" height="8" fill="#2e5aa8" stroke={INK} strokeWidth="1" />
          <Hand x={-2} y={-112} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "ice":
      return (
        <g>
          <path d={`M6 0 q-10 -36 2 -70 h${w - 30} q12 34 2 70 z`} fill="#cfe8f2" fillOpacity="0.75" stroke={INK} strokeWidth="1.3" />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={14 + (i % 3) * 24} y={-22 - Math.floor(i / 3) * 22} width="16" height="14" fill="#fff" fillOpacity="0.7" stroke="#8ab8cc" strokeWidth="1" transform={`rotate(${(i * 23) % 30 - 15} ${22 + (i % 3) * 24} ${-15 - Math.floor(i / 3) * 22})`} />
          ))}
          <Hand x={10} y={-78} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    case "medbox": {
      const cols = n(3);
      return (
        <g>
          {Array.from({ length: cols }, (_, i) =>
            Array.from({ length: f > 0.5 || i === 0 ? 2 : 1 }, (_, j) => (
              <g key={`${i}-${j}`} transform={`translate(${i * 34} ${-j * 34})`}>
                <rect x="0" y="-32" width="31" height="32" fill="#fbfaf6" stroke={INK} strokeWidth="1.2" />
                <rect x="0" y="-32" width="31" height="8" fill={item.tint ?? "#2c7a5a"} />
                {item.drugClass ? <DrugMark x={22} y={-12} cls={item.drugClass} /> : null}
                <line x1="4" y1="-16" x2="16" y2="-16" stroke="#9aa39e" strokeWidth="1.5" />
                <line x1="4" y1="-10" x2="13" y2="-10" stroke="#9aa39e" strokeWidth="1.5" />
              </g>
            )),
          )}
          <Hand x={0} y={-80} size={15} fill="#f1e3bf">{item.label}</Hand>
        </g>
      );
    }
  }
}

/** Green circle for over-the-counter, red circle with K for prescription drugs. */
function DrugMark({ x, y, cls }: { x: number; y: number; cls: "bebas" | "keras" }) {
  return cls === "bebas" ? (
    <circle cx={x} cy={y} r="5" fill="#2f8a3e" stroke={INK} strokeWidth="1" />
  ) : (
    <g>
      <circle cx={x} cy={y} r="5.5" fill="#c62d22" stroke={INK} strokeWidth="1" />
      <text x={x} y={y + 3} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fff" className="font-sans">
        K
      </text>
    </g>
  );
}

function wrap(text: string, max: number): [string, string?] {
  const words = text.split(" ");
  let a = "";
  let i = 0;
  while (i < words.length && (a + " " + words[i]).trim().length <= max) a = (a + " " + words[i++]).trim();
  if (i >= words.length) return [a];
  let b = words.slice(i).join(" ");
  if (b.length > max) b = `${b.slice(0, max - 1).trimEnd()}…`;
  return [a, b];
}

function ddmm(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function rupiah(n: number) {
  return `Rp${Math.round(n).toLocaleString("id-ID")}`;
}
