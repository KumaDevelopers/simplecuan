import {randomUUID} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';

const unpack=value=>value?JSON.parse(gunzipSync(Buffer.from(value,'base64')).toString()):null;
const pack=value=>gzipSync(JSON.stringify(value),{level:1}).toString('base64');

// The database clock and the lease token arbitrate concurrent Vercel instances.
// A late worker can never return its unpublished calculation to the caller.
export async function sharedScan(sql,symbol,compute,seen=-1,metadataOnly=false){
 const token=randomUUID();
 const [claim]=await sql`UPDATE sc_golden_shared SET owner_id=${token},
   lease_until=now()+interval '55 seconds'
   WHERE symbol=${symbol} AND refresh_at<=now() AND (lease_until IS NULL OR lease_until<=now())
   RETURNING payload,revision`;
 if(claim){
   try{
     const previous=unpack(claim.payload);
     const next=await compute(symbol,previous);
     if(next.market.id!==symbol || !Number.isFinite(next.updatedAt) || next.updatedAt<=(previous?.updatedAt??0))
       throw Error('Invalid Golden snapshot');
     const [saved]=await sql`UPDATE sc_golden_shared SET payload=${pack(next)},revision=revision+1,
       owner_id=NULL,lease_until=NULL,failed=false,refresh_at=now()+interval '15 seconds'
       WHERE symbol=${symbol} AND owner_id=${token} AND lease_until>now() AND revision=${claim.revision}
       RETURNING revision`;
     if(saved)return {revision:Number(saved.revision),data:next,failed:false};
   }catch(error){
     console.warn('Golden scan unavailable',symbol,error?.name);
     await sql`UPDATE sc_golden_shared SET owner_id=NULL,lease_until=NULL,failed=true,
       refresh_at=now()+interval '15 seconds' WHERE symbol=${symbol} AND owner_id=${token}`;
   }
 }
 return readGolden(sql,symbol,seen,metadataOnly);
}

export async function readGolden(sql,symbol,seen=-1,metadataOnly=false){
 const [row]=await sql`SELECT revision,failed,refresh_at < now()-interval '90 seconds' AS overdue,CASE WHEN NOT ${metadataOnly} AND revision<>${seen} THEN payload END AS payload
   FROM sc_golden_shared WHERE symbol=${symbol}`;
 if(!row)throw Error('Missing Golden row');
 return {revision:Number(row.revision),failed:row.failed||row.overdue===true,data:unpack(row.payload)};
}
