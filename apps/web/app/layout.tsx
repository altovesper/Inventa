import type { Metadata } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, IBM_Plex_Sans_Condensed, Kalam } from "next/font/google";
import "./globals.css";
import { PageLoader } from "@/components/page-loader";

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
        <PageLoader label="Menghitung rak">
          {/* Boxes from the hero shelf land one by one while the next page loads. */}
          <svg width="132" height="92" viewBox="0 0 132 92" aria-hidden="true" focusable="false">
            <g className="pl-box pl-b1">
              <rect x="18" y="42" width="34" height="28" rx="1.5" fill="#c99459" stroke="#10231f" strokeWidth="1.5" />
              <path d="M35.0 42v11.76" stroke="#efe2cb" strokeWidth="4" />
            </g>
            <g className="pl-box pl-b2">
              <rect x="56" y="30" width="26" height="40" rx="1.5" fill="#c99459" stroke="#10231f" strokeWidth="1.5" />
              <path d="M69.0 30v16.8" stroke="#efe2cb" strokeWidth="4" />
            </g>
            <g className="pl-box pl-b3">
              <rect x="86" y="48" width="30" height="22" rx="1.5" fill="#c99459" stroke="#10231f" strokeWidth="1.5" />
              <path d="M101.0 48v9.24" stroke="#efe2cb" strokeWidth="4" />
            </g>
            <rect x="8" y="70" width="116" height="6" fill="#71857c" />
            <path d="M14 76v12M118 76v12" stroke="#71857c" strokeWidth="4" />
            <g className="pl-tag"><rect x="92" y="77" width="26" height="11" fill="#f2c94c" /><path d="M96 82.5h18" stroke="#10231f" strokeWidth="1.5" /></g>
          </svg>
        </PageLoader>
      </body>
    </html>
  );
}
