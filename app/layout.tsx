import type { Metadata } from "next";
import Alerts from "../components/sc-alerts";
import SessionWatch from "../components/sc-session-watch";
import "./globals.css";
import "./portal.css";
import { themeBootstrap } from "../lib/site-theme.mjs";

import { siteName, siteUrl, siteTitle, siteDescription, socialTitle, socialImage } from "../lib/site-seo";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  applicationName: siteName,
  icons: {
    icon: [
      { url: siteUrl + "/simplecuan-icon.png", type: "image/png", sizes: "96x96" },
    ],
    shortcut: siteUrl + "/favicon.ico",
    apple: { url: siteUrl + "/simplecuan-icon.png", type: "image/png", sizes: "96x96" },
  },
  openGraph: {
    type: "website", locale: "id_ID", siteName,
    title: socialTitle, description: siteDescription, images: [socialImage],
  },
  twitter: { card: "summary_large_image", title: socialTitle, description: siteDescription, images: [socialImage.url] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" data-sc-theme="light" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }}/></head><body><Alerts>{children}</Alerts><SessionWatch/></body></html>;
}
