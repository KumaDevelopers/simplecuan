import type {Metadata} from 'next';
import {botURL,ready} from '../../../server/orlena.mjs';
import {pageSession,database} from '../../../server/member-auth';
import FreeAccessPage from '../../../components/orlena-claim';
export const metadata:Metadata={title:'Akses Gratis 1 Minggu | SimpleCuan',description:'Cara mendapatkan dan mengklaim kode unik SimpleCuan dari OrlenaBot.',alternates:{canonical:'/paket/gratis'}};
export default async function Page(){
 const state=await pageSession();
 const sql=database();
 const config=sql?await sql`SELECT target,enabled,referrals,group_url FROM sc_bot_config`.catch(()=>[]):[];
 return <FreeAccessPage state={state} offer={{target:Number(config[0]?.target??5),available:!!(ready()&&config[0]?.enabled&&config[0]?.referrals),group:config[0]?.enabled?config[0]?.group_url:'',bot:botURL()}}/>;
}
