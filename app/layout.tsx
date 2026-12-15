import type { Metadata } from "next";
import SessionWatch from "../components/sc-session-watch";
import "./globals.css";
import "./portal.css";
import { themeBootstrap } from "../lib/site-theme.mjs";

import { siteUrl, siteTitle, siteDescription, socialTitle, socialImage } from "../lib/site-seo";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  applicationName: "SimpleCuan",
  icons: {
    icon: [
      { url: "/simplecuan-icon.png", type: "image/png", sizes: "96x96" },
      { url: "/favicon.ico", type: "image/x-icon", sizes: "96x96" },
    ],
    shortcut: "/favicon.ico",
  },
  openGraph: {
    type: "website", locale: "id_ID", siteName: "SimpleCuan",
    title: socialTitle, description: siteDescription, images: [socialImage],
  },
  twitter: { card: "summary_large_image", title: socialTitle, description: siteDescription, images: [socialImage.url] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" data-sc-theme="light" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }}/></head><body>{children}<SessionWatch/></body></html>;
}
