import { load } from "cheerio";
import type { NextRequest } from "next/server";
import { memberDenied } from "../../../server/member-auth";
import { privateJson } from "../../../server/editorial";

const focus = /emas|gold|xau|forex|rupiah|dolar|dollar|suku bunga|inflasi|\bfed\b|\becb\b|kripto|crypto|bitcoin|ethereum|btc|solana/i;
const sources = [
  { name: "MIFX", topic: "Forex & emas", url: "https://mifx.com/news/category/Forex", path: /^\/news\/read-news\/\d+/ },
  { name: "Coinvestasi", topic: "Kripto", url: "https://coinvestasi.com/berita", path: /^\/berita\/[^/]+/ },
  { name: "Indodax Academy", topic: "Kripto", url: "https://indodax.com/academy/berita/", path: /^\/academy\/(?!berita\/|category\/|tag\/|page\/)[^/]+\/?$/ },
  { name: "TokoNews", topic: "Bitcoin", url: "https://news.tokocrypto.com/crypto/bitcoin/", path: /^\/(?!category\/|tag\/|crypto\/|author\/|page\/)[^/]+\/?$/ },
  { name: "CNBC Indonesia", topic: "Valas, emas & makro", url: "https://www.cnbcindonesia.com/market", path: /^\/(market|research|news)\/\d[\d-]+\//, filter: true },
];

export async function GET(request: NextRequest) {
  const denied = await memberDenied(request);
  if (denied) return denied;
  const data = await Promise.all(sources.map(async source => {
    const articles = new Map<string, { url: string; title: string }>();
    const origin = new URL(source.url).origin;
    try {
      const res = await fetch(source.url, { signal: AbortSignal.timeout(6500), next: { revalidate: 900 } });
      if (!res.ok) throw Error("Feed tidak tersedia");
      const $ = load(await res.text());
      $("a[href]").each((_, anchor) => {
        const el = $(anchor);
        let link: URL;
        try { link = new URL(el.attr("href")!, source.url); } catch { return; }
        if (link.origin !== origin || !source.path.test(link.pathname) || articles.has(link.pathname)) return;
        const heading = el.find("h1,h2,h3,h4,h5,h6,[class*='title']").first().text();
        const title = (heading || el.attr("title") || el.text() || el.find("img").attr("alt") || "").replace(/\s+/g, " ").trim();
        if (title.length < 20 || (source.filter && !focus.test(title))) return;
        link.search = "";
        link.hash = "";
        articles.set(link.pathname, { title: title.slice(0, 145), url: link.href });
      });
    } catch {
      // The member still gets the link to this source's news section.
    }
    return { name: source.name, topic: source.topic, url: source.url, articles: [...articles.values()].slice(0, 5) };
  }));
  return privateJson(data);
}
