import type {Metadata} from 'next';
import {pageSession} from '../../server/member-auth';
import MembershipPage from '../../components/sc-membership';
export const metadata:Metadata={title:'Paket Member | SimpleCuan'};
export default async function Page({searchParams}:{searchParams:Promise<{plan?:string}>}){
 const state=await pageSession(),params=await searchParams;
 return <MembershipPage initialState={state} initialPlan={params.plan||''}/>;
}
