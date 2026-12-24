import type { ReactNode } from "react";
import { Toaster } from "./admin-actions";
import { Footer } from "./footer";
import { Header } from "./header";

export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 pb-16">{children}</main>
      <Footer />
      {/* Confirmations after a dialog, such as a report sent from a listing page. */}
      <Toaster />
    </div>
  );
}
