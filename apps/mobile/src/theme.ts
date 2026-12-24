// Hex values for places that cannot take a className (icon colors, Switch,
// placeholder text). Keep in step with global.css.

export const color = {
  background: "#ECE8DC",
  card: "#FFFDF8",
  ink: "#10231F",
  muted: "#4C5A55",
  faint: "#6B7570",
  border: "#D4CCBA",
  hairline: "#E6E0D1",
  input: "#8C8473",
  secondary: "#E7E1D2",
  primary: "#0E6B61",
  primaryPressed: "#0B564E",
  accent: "#DCECE7",
  pine: "#0F3D37",
  reorder: "#B2421C",
  reorderSoft: "#F7E2D7",
  expiry: "#8C5E00",
  expirySoft: "#F6E8C3",
  recount: "#3C4C66",
  recountSoft: "#E0E5EE",
  // Stockroom palette shared with the web app (apps/web/app/globals.css).
  wall: "#0F3D37",
  price: "#F2C94C",
  kraft: "#C99459",
  kraftSoft: "#EFE2CB",
  steel: "#71857C",
  manila: "#F1E3BF",
  receipt: "#FBF7EC",
  cream: "#F4EEDD",
  creamDim: "#B9C7C0",
  white: "#FFFFFF",
} as const;

export type TaskTone = "reorder" | "expiry" | "recount";

export const KIND: Record<TaskTone, { label: string; fg: string; bg: string }> = {
  reorder: { label: "Pesan ulang", fg: color.reorder, bg: color.reorderSoft },
  expiry: { label: "Kedaluwarsa", fg: color.expiry, bg: color.expirySoft },
  recount: { label: "Periksa stok", fg: color.recount, bg: color.recountSoft },
};

export const ROLE_LABEL: Record<string, string> = {
  owner: "Pemilik",
  manager: "Manajer",
  warehouse_staff: "Staf gudang",
  viewer: "Pengamat",
};
