import type { Metadata } from "next";
import { Cinzel, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PoE2 The Flipper: 2-Hop & 3-Hop Arbitrage + Profit per Gold",
  description:
    "Path of Exile 2 Currency Exchange 2-Hop and 3-Hop Arbitrage scanner ranked by Profit per 1,000 Gold and hourly liquidity from poe.ninja.",
  openGraph: {
    title: "PoE2 The Flipper: Arbitrage & Profit per 1,000 Gold",
    description:
      "Scan Path of Exile 2 currency exchange 2-hop and 3-hop flips ranked by Profit per 1,000 Gold, ROI, and hourly liquidity.",
    type: "website",
    siteName: "PoE2 The Flipper",
  },
  twitter: {
    card: "summary",
    title: "PoE2 The Flipper: Arbitrage & Profit per 1,000 Gold",
    description:
      "Scan Path of Exile 2 currency exchange 2-hop and 3-hop flips ranked by Profit per 1,000 Gold and hourly liquidity.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[#0E0D0B] text-[#ECE6DA] antialiased selection:bg-[#D4A44C]/30 selection:text-[#F6EBD4]">
        {children}
      </body>
    </html>
  );
}
