import { redirect, notFound } from 'next/navigation';
import { pageSession } from '../../../server/member-auth';
import { MemberPortal } from '../../../components/sc-home';
const sections=['update','beranda','kalender','prediksi','market','golden','sentimen','berita','indikator','kalkulator','komunitas','support','suara'];
export default async function MemberPage({params}:{params:Promise<{section:string}>}){
 const state=await pageSession();
 if(state.reason==='expired') redirect('/paket?reason=expired');
 const user=state.reason?null:state.user;
 if(!user) redirect('/masuk'+(state.reason?'?session='+encodeURIComponent(state.reason):''));
 const {section}=await params;
 if(section==='sinyal')redirect('/portal/golden');
 if(section==='pengaturan')redirect('/portal/suara');
 if(!sections.includes(section)) notFound();
 return <MemberPortal user={user} section={section}/>;
}
