import type { Metadata } from "next";
import "./globals.css";
import "./portal.css";

export const metadata: Metadata = {
  title: "SimpleCuan — Sinyal, chart dan kalender ekonomi",
  description: "Analisis pasar, pantau berita ekonomi, dan uji indikator dalam satu workspace.",
  icons: { icon: "/simplecuan.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: `try { const saved = localStorage.getItem("simplecuan:theme"); document.documentElement.dataset.scTheme = saved === "dark" || (!saved && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light"; } catch {}` }}/></head><body>{children}</body></html>;
}
