import type { Metadata } from "next";
import "./globals.css";
import { SdgsProvider } from "@/context/SdgsContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ATLAS | Aplikasi Terpadu pengeLolaan dAta SDG's",
  description:
    "ATLAS (Aplikasi Terpadu pengeLolaan dAta SDG's) untuk pengelolaan data, target tahunan, realisasi semesteran, dan dokumen eviden resmi BKPSDM Kota Pekalongan (2025-2030).",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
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
