import type {Metadata} from 'next';
import {pageSession} from '../../server/member-auth';
import Checkout from '../../components/sc-checkout';
export const metadata:Metadata={title:'Pembayaran | SimpleCuan',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{plan?:string;order?:string}>}){
 const params=await searchParams,state=await pageSession();return <Checkout state={state} initialPlan={params.plan||''} initialOrder={params.order||''}/>;
}
