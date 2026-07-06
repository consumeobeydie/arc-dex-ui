import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const mono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ArcDEX — USDC/EURC Swap on Arc Testnet",
  description: "The first AMM on Arc Testnet. Swap USDC and EURC with sub-second finality and $0.0001 gas.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={mono.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
