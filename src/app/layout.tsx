import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Sans+Thai:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#0E0D0B] text-[#ECE6DA] antialiased selection:bg-[#D4A44C]/30 selection:text-[#F6EBD4]">
        {children}
      </body>
    </html>
  );
}
