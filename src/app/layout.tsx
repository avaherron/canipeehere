import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";

// next/font downloads these at build time and serves them from our own domain,
// so visitors' browsers never contact Google.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Can I Pee Here?", template: "%s · Can I Pee Here?" },
  description:
    "What the bathroom is like at restaurants, stores and public places in Northwest Arkansas.",
};

export const viewport: Viewport = {
  themeColor: "#f4f6f5",
  // Let the map run under the iPhone notch and home bar; the page pads itself with safe-area insets.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`}>
      <body className="bg-ground font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
