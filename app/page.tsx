import { redirect } from 'next/navigation';
import { pageSession } from '../server/member-auth';
import Home from '../components/sc-home';
import type { Metadata } from 'next';
import { siteName, siteUrl, siteDescription, socialTitle, socialImage } from '../lib/site-seo';

export const metadata: Metadata = {
 alternates: { canonical: '/' },
 openGraph: { type: 'website', locale: 'id_ID', siteName, url: '/', title: socialTitle, description: siteDescription, images: [socialImage] },
};
const websiteSchema = { '@context': 'https://schema.org', '@type': 'WebSite', name: siteName, alternateName: ['SimpleCuan', 'SimpleCuanID'], inLanguage: 'id-ID', url: siteUrl + '/' };
export default async function Page(){
 const state=await pageSession();
 if(state.reason==='expired') redirect('/paket?reason=expired');
 const user=state.reason?null:state.user;
 if(user) redirect(user.role==='admin'?'/admin':'/portal/beranda');
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema).replace(/</g, '\\u003c') }}/><Home/></>;
}
