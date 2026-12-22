import {database} from './member-auth';
import type {DokuOrder} from './doku';
// The database function locks the member and invoice rows and completes both
// in one transaction. Retries do not create another member.
export async function approveManual(order:DokuOrder){
 const sql=database();
 if(!sql||order.mode!=='manual'||!['pending','completed'].includes(order.status))return 'invalid';
 const [row]=await sql`SELECT sc_manual_approve_auto(${order.id}) AS result`;
 return String(row?.result??'invalid');
}
