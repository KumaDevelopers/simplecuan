import { redirect } from 'next/navigation';
import { pageIdentity } from '../server/member-auth';
import Home from '../components/sc-home';
export default async function Page(){
 const user=await pageIdentity();
 if(user) redirect(user.role==='admin'?'/admin':'/portal/beranda');
 return <Home/>;
}
