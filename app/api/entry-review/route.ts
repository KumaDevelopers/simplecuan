import type {NextRequest} from 'next/server';
import {memberDenied} from '../../../server/member-auth';
import snapshot from '../../../server/entry-review.json';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 const denied=await memberDenied(req);
 if(denied)return denied;
 return Response.json(snapshot,{headers:{'Cache-Control':'private, no-store'}});
}
