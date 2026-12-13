import type { NextRequest } from 'next/server';
import { adminAccess, fail, privateJson } from '../../../../server/editorial';
import { economicCalendar } from '../../../../lib/public-market.mjs';
import { todayHighImpactUsd } from '../../../../lib/high-impact-news.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  try {
    const admin = await adminAccess(request,false);
    if (admin instanceof Response) return admin;
    const now = Date.now();
    const feed = await economicCalendar((url,init)=>fetch(url,{...init,next:{revalidate:120}}),now);
    return privateJson({events:todayHighImpactUsd(feed,now),checkedAt:now});
  } catch {return fail('Kalender high impact USD belum tersedia. Coba muat ulang.');}
}
