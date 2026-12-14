import { redirect } from 'next/navigation';
import { pageSession } from '../server/member-auth';
import Home from '../components/sc-home';
export default async function Page(){
 const state=await pageSession();
 if(state.reason==='expired') redirect('/paket?reason=expired');
 const user=state.reason?null:state.user;
 if(user) redirect(user.role==='admin'?'/admin':'/portal/beranda');
 return <Home/>;
}
