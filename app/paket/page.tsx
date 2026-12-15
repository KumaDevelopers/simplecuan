import type {Metadata} from 'next';
import {pageSession} from '../../server/member-auth';
import MembershipPage from '../../components/sc-membership';
import { siteName, socialImage } from '../../lib/site-seo';
const title = 'Paket Member | ' + siteName;
const description = 'Kenali paket member SimpleCuan Indonesia untuk mengakses Azusa Golden, chart dan indikator, serta berita dan prediksi pasar.';
export const metadata:Metadata={title,description,alternates:{canonical:'/paket'},openGraph:{type:'website',locale:'id_ID',siteName,url:'/paket',title,description,images:[socialImage]},twitter:{card:'summary_large_image',title,description,images:[socialImage.url]}};
export default async function Page({searchParams}:{searchParams:Promise<{plan?:string}>}){
 const state=await pageSession(),params=await searchParams;
 return <MembershipPage initialState={state} initialPlan={params.plan||''}/>;
}
