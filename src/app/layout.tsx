import type { Metadata } from "next";
import "./globals.css";
import { SdgsProvider } from "@/context/SdgsContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ATLAS | Aplikasi Terpadu pengeLolaan dAta SDG's",
  description:
    "ATLAS (Aplikasi Terpadu pengeLolaan dAta SDG's) untuk pengelolaan data, target tahunan, realisasi semesteran, dan dokumen eviden resmi BKPSDM Kota Pekalongan (2025-2030).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="antialiased selection:bg-amber-100 selection:text-slate-900"
      >
        <SdgsProvider>
          <AppShell>{children}</AppShell>
        </SdgsProvider>
      </body>
    </html>
  );
}
