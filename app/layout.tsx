import type { Metadata } from "next";
import SessionWatch from "../components/sc-session-watch";
import "./globals.css";
import "./portal.css";
import { themeBootstrap } from "../lib/site-theme.mjs";

export const metadata: Metadata = {
  title: "SimpleCuan — Sinyal, chart dan kalender ekonomi",
  description: "Analisis pasar, pantau berita ekonomi, dan uji indikator dalam satu workspace.",
  icons: { icon: "/simplecuan.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" data-sc-theme="light" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }}/></head><body>{children}<SessionWatch/></body></html>;
}
