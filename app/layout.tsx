import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartFeedback from "@/components/CartFeedback";
import { CartProvider } from "@/components/CartProvider";
import { SITE_URL } from "@/lib/site";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Northern Stingers – fiske och livsstil", template: "%s | Northern Stingers" },
  description: "Egna fiskeprodukter, kläder och livsstilsprodukter från Northern Stingers.",
  icons: { icon: "/logo/n-black-on-white.webp" },
  openGraph: { siteName: "Northern Stingers", locale: "sv_SE", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv" className={sans.variable}>
      <body className="font-sans">
        <a href="#main" className="skip-link">Hoppa till innehållet</a>
        <CartProvider>
          <CartFeedback>
            <Header />
            <main id="main" tabIndex={-1}>{children}</main>
            <Footer />
          </CartFeedback>
        </CartProvider>
      </body>
    </html>
  );
}
