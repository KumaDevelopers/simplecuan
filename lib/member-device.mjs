export function deviceLabel(agent = "") {
  const ua = String(agent).slice(0, 1500);
  let os = /iPad/i.test(ua) ? "iPadOS" : /iPhone|iPod/i.test(ua) ? "iOS" : /Android/i.test(ua) ? "Android" : /Windows/i.test(ua) ? "Windows" : /CrOS/i.test(ua) ? "ChromeOS" : /Macintosh|Mac OS X/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "OS tidak diketahui";
  const browser = /Edg(?:A|iOS)?\//i.test(ua) ? "Edge" : /SamsungBrowser\//i.test(ua) ? "Samsung Internet" : /OPR\/|Opera/i.test(ua) ? "Opera" : /Firefox\/|FxiOS\//i.test(ua) ? "Firefox" : /Chrome\/|CriOS\//i.test(ua) ? "Chrome" : /Safari\//i.test(ua) ? "Safari" : "Browser tidak diketahui";
  const kind = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? "Tablet" : /iPhone|iPod|Android|Mobile/i.test(ua) ? "Ponsel" : "Komputer";
  if (!ua) return "Perangkat tidak diketahui";
  return `${kind} · ${os} · ${browser}`;
}
export function approximateLocation(headers) {
  // Approximate IP-derived metadata from Vercel, not GPS and not a street address.
  return [...new Set(["x-vercel-ip-city", "x-vercel-ip-country-region", "x-vercel-ip-country"].map(key => {
    const raw = headers.get(key) || "";
    let text = raw;
    try { text = decodeURIComponent(raw); } catch {}
    return text.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80);
  }).filter(Boolean))].join(", ") || "Tidak tersedia";
}
