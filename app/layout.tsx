import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Outfit, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";

// Maru's typefaces: Outfit for titles and figures, Hanken Grotesk for text, Spline Sans Mono for labels.
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const spline = Spline_Sans_Mono({ variable: "--font-spline", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Bapdo",
  description: "Suivi du poids et de la nutrition",
  appleWebApp: { capable: true, title: "Bapdo", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eaece8" },
    { media: "(prefers-color-scheme: dark)", color: "#141216" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${outfit.variable} ${hanken.variable} ${spline.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
