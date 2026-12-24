import type { Metadata } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, IBM_Plex_Sans_Condensed, Kalam } from "next/font/google";
import "./globals.css";

const plexCondensed = IBM_Plex_Sans_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-plex-condensed",
});
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-mono" });
// Marker writing on cartons and tags only, never interface text.
const kalam = Kalam({ subsets: ["latin"], weight: ["700"], variable: "--font-kalam" });

const SITE = "https://inventa.scripta.web.id";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Inventa · Stok rapi, keputusan jelas", template: "%s · Inventa" },
  description: "Aplikasi stok yang memberi tahu apa yang harus dikerjakan hari ini, lengkap dengan dampak Rupiah, pesan ulang, dan stok opname. Dibangun oleh SCRIPTA Team.",
  keywords: ["aplikasi stok", "inventaris", "stok opname", "manajemen gudang", "SCRIPTA Team"],
  authors: [{ name: "SCRIPTA Team", url: "https://scripta.web.id" }],
  creator: "SCRIPTA Team",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: SITE,
    siteName: "Inventa",
    title: "Inventa · Stok rapi, keputusan jelas",
    description: "Aplikasi stok yang memberi tahu apa yang harus dikerjakan hari ini, lengkap dengan dampak Rupiah, pesan ulang, dan stok opname. Dibangun oleh SCRIPTA Team.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Inventa di web dan ponsel" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
  robots: { index: true, follow: true },
};

// Structured data so search engines can show the product as an app built by SCRIPTA Team.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Inventa",
  url: SITE,
  description: metadata.description,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web, Android, iOS",
  inLanguage: "id",
  image: `${SITE}/og.jpg`,
  offers: { "@type": "Offer", price: "0", priceCurrency: "IDR" },
  creator: { "@type": "Organization", name: "SCRIPTA Team", url: "https://scripta.web.id" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plexCondensed.variable} ${hanken.variable} ${plexMono.variable} ${kalam.variable}`}>
      <body className="min-h-dvh leading-5">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        {children}
      </body>
    </html>
  );
}
