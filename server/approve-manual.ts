import {database} from './member-auth';
import type {DokuOrder} from './doku';
// Caller has checked admin session and confirmation. Lock in the same
// order as sc_doku_paid so a concurrent cancellation cannot grant access.
export async function approveManual(order:DokuOrder){
 const sql=database();
 if(!sql||order.mode!=='manual'||order.status!=='pending')return 'invalid';
 const [,rows]=await sql.transaction([
  sql`LOCK TABLE sc_members IN SHARE ROW EXCLUSIVE MODE`,
  sql`WITH eligible AS MATERIALIZED (
   SELECT id,amount FROM sc_doku_orders WHERE id=${order.id} AND mode='manual'
    AND status='pending' AND paid_at IS NULL AND initiated_at IS NOT NULL FOR UPDATE
  ) SELECT sc_doku_paid(id,'manual',amount) AS result FROM eligible`
 ]);
 return String(rows[0]?.result??'invalid');
}
