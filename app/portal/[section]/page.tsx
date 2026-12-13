import { redirect, notFound } from 'next/navigation';
import { pageIdentity } from '../../../server/member-auth';
import { MemberPortal } from '../../../components/sc-home';
const sections=['beranda','sinyal','kalender','prediksi','golden','berita','indikator','kalkulator'];
export default async function MemberPage({params}:{params:Promise<{section:string}>}){
 const user=await pageIdentity();
 if(!user) redirect('/masuk');
 const {section}=await params;
 if(!sections.includes(section)) notFound();
 return <MemberPortal user={user} section={section}/>;
}
