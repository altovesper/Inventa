import type { Metadata } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, IBM_Plex_Sans_Condensed } from "next/font/google";
import "./globals.css";

const plexCondensed = IBM_Plex_Sans_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-plex-condensed",
});
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: { default: "Inventa · Stok rapi, keputusan jelas", template: "%s · Inventa" },
  description: "Aplikasi stok yang memberi tahu apa yang harus dikerjakan hari ini. Proyek contoh oleh SCRIPTA Team.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plexCondensed.variable} ${hanken.variable} ${plexMono.variable}`}>
      <body className="min-h-dvh leading-5">{children}</body>
    </html>
  );
}
