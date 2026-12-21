// Hex values for places that cannot take a className (icon colors, Switch,
// placeholder text). Keep in step with global.css.

export const color = {
  background: "#F5F4F0",
  card: "#FFFFFF",
  ink: "#13201D",
  muted: "#5D6763",
  faint: "#8A928E",
  border: "#E1DFD8",
  input: "#D3D1C9",
  secondary: "#ECEBE5",
  primary: "#0E6B61",
  primaryPressed: "#0B564E",
  accent: "#E4EFEC",
  pine: "#0F3D37",
  reorder: "#B2421C",
  reorderSoft: "#F8E6DC",
  expiry: "#8C5E00",
  expirySoft: "#F7ECD0",
  recount: "#3C4C66",
  recountSoft: "#E4E8EF",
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
