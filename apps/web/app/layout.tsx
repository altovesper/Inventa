import type { Metadata } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: { default: "Inventa", template: "%s · Inventa" },
  description: "Aplikasi stok yang memberi tahu apa yang harus dikerjakan hari ini. Proyek contoh oleh SCRIPTA Team.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plexSans.variable} ${hanken.variable} ${plexMono.variable}`}>
      <body className="min-h-dvh text-[14px] leading-5">{children}</body>
    </html>
  );
}
