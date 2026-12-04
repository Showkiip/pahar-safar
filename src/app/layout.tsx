import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { SITE_URL } from "@/lib/seo";
import { t } from "@/lib/strings";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: t.meta.homeTitle, template: `%s | ${t.brand}` },
  description: t.meta.homeDescription,
  openGraph: { siteName: t.brand, type: "website" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Browser extensions (Grammarly, ColorZilla, etc.) add attributes to <html> and <body>
    // before React hydrates. This ignores attribute mismatches on these two elements only.
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans antialiased" suppressHydrationWarning>
        <Header />
        <main className="flex-1 pb-16">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
