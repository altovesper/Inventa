import { StyleSheet } from "react-native";

// Same tokens as apps/web/app/globals.css. Mobile keeps the formal look but
// sizes for a thumb: 48 pt targets, 16 pt body text, nothing below 12 pt.

export const color = {
  ink: "#10231F",
  muted: "#4C5A55",
  faint: "#6B7570",
  paper: "#F2EFE6",
  paperDeep: "#E7E1D2",
  sheet: "#FFFDF8",
  line: "#D4CCBA",
  lineSoft: "#E6E0D1",
  pine: "#0F3D37",
  pineDeep: "#0A2C28",
  teal: "#0E6B61",
  tealBright: "#1F8F81",
  tealSoft: "#DCECE7",
  rust: "#B2421C",
  rustSoft: "#F7E2D7",
  ochre: "#8C5E00",
  ochreSoft: "#F6E8C3",
  slate: "#3C4C66",
  slateSoft: "#E0E5EE",
  brass: "#E3B23C",
  white: "#FFFFFF",
} as const;

export const font = {
  display: "IBMPlexSansCondensed_700Bold",
  displaySemi: "IBMPlexSansCondensed_600SemiBold",
  body: "HankenGrotesk_400Regular",
  bodyMedium: "HankenGrotesk_500Medium",
  bodySemi: "HankenGrotesk_600SemiBold",
  bodyBold: "HankenGrotesk_700Bold",
  mono: "IBMPlexMono_400Regular",
  monoMedium: "IBMPlexMono_500Medium",
} as const;

export const radius = { xs: 3, sm: 4, md: 6 } as const;
export const hairline = 1.5;
export const touch = 48;

export const type = StyleSheet.create({
  eyebrow: { fontFamily: font.monoMedium, fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", color: color.teal },
  label: { fontFamily: font.monoMedium, fontSize: 11.5, letterSpacing: 0.7, textTransform: "uppercase", color: color.muted },
  h1: { fontFamily: font.display, fontSize: 30, lineHeight: 33, color: color.ink, letterSpacing: -0.3 },
  h2: { fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.ink },
  h3: { fontFamily: font.display, fontSize: 18, lineHeight: 22, color: color.ink },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23, color: color.ink },
  bodySmall: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted },
  strong: { fontFamily: font.bodyBold, fontSize: 16, lineHeight: 22, color: color.ink },
  amount: { fontFamily: font.display, fontSize: 20, color: color.ink, fontVariant: ["tabular-nums"] },
  mono: { fontFamily: font.mono, fontSize: 13, color: color.muted, fontVariant: ["tabular-nums"] },
});

export const KIND = {
  reorder: { label: "Pesan ulang", fg: color.rust, bg: color.rustSoft },
  expiry: { label: "Kedaluwarsa", fg: color.ochre, bg: color.ochreSoft },
  recount: { label: "Periksa stok", fg: color.slate, bg: color.slateSoft },
} as const;

export const ROLE_LABEL: Record<string, string> = {
  owner: "Pemilik",
  manager: "Manajer",
  warehouse_staff: "Staf gudang",
  viewer: "Pengamat",
};
