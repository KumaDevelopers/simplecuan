import type { Metadata } from 'next';
import { siteName, siteUrl, socialImage } from './site-seo';
import { publicPage, type PublicPageKey } from './public-pages';

export function featureMetadata(key: PublicPageKey): Metadata {
 const page = publicPage(key), title = page.title.includes(siteName) ? page.title : `${page.title} | ${siteName}`, description = page.description;
 return { title, description, alternates: { canonical: page.path },
   openGraph: { type: 'website', locale: 'id_ID', siteName, url: page.path, title, description, images: [socialImage] },
   twitter: { card: 'summary_large_image', title, description, images: [socialImage.url] } };
}
export function breadcrumbSchema(key: PublicPageKey) {
 const page = publicPage(key);
 return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: 'Beranda', item: siteUrl + '/' },
  { '@type': 'ListItem', position: 2, name: page.title, item: siteUrl + page.path },
 ] };
}
