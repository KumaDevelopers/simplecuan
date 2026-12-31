import {randomUUID} from 'node:crypto';
import {cachedSnapshot,rememberSnapshot,encodeSnapshot as pack,decodeSnapshot} from './snapshot-cache.mjs';

const unpack=value=>value?decodeSnapshot(value):null;
// The database clock and the lease token arbitrate concurrent Vercel instances.
// A late worker can never return its unpublished calculation to the caller.
export async function sharedScan(sql,symbol,compute,seen=-1,metadataOnly=false){
 const token=randomUUID();
 const [claim]=await sql`UPDATE sc_golden_shared SET owner_id=${token},
   lease_until=now()+interval '55 seconds'
   WHERE symbol=${symbol} AND refresh_at<=now() AND (lease_until IS NULL OR lease_until<=now())
   RETURNING revision`;
 if(claim){
   try{
     const slot='golden/'+symbol;
     let previous=await cachedSnapshot(slot,claim.revision);
     if(!previous){
       const [prior]=await sql`SELECT payload FROM sc_golden_shared WHERE symbol=${symbol} AND revision=${claim.revision} AND owner_id=${token}`;
       if(!prior)throw Error('Lost Golden lease');
       previous=unpack(prior.payload);
     }
     const next=await compute(symbol,previous);
     if(next.market.id!==symbol || !Number.isFinite(next.updatedAt) || next.updatedAt<=(previous?.updatedAt??0))
       throw Error('Invalid Golden snapshot');
     const packed=pack(next);
     const [saved]=await sql`UPDATE sc_golden_shared SET payload=${packed},revision=revision+1,
       owner_id=NULL,lease_until=NULL,failed=false,refresh_at=now()+interval '45 seconds'
       WHERE symbol=${symbol} AND owner_id=${token} AND lease_until>now() AND revision=${claim.revision}
       RETURNING revision`;
     if(saved)await rememberSnapshot(slot,saved.revision,packed);
     if(saved)return {revision:Number(saved.revision),data:next,failed:false};
   }catch(error){
     console.warn('Golden scan unavailable',symbol,error?.name);
     await sql`UPDATE sc_golden_shared SET owner_id=NULL,lease_until=NULL,failed=true,
       refresh_at=now()+interval '45 seconds' WHERE symbol=${symbol} AND owner_id=${token}`;
   }
 }
 return readGolden(sql,symbol,seen,metadataOnly);
}

export async function readGolden(sql,symbol,seen=-1,metadataOnly=false){
 const [row]=await sql`SELECT revision,failed,refresh_at < now()-interval '90 seconds' AS overdue
   FROM sc_golden_shared WHERE symbol=${symbol}`;
 if(!row)throw Error('Missing Golden row');
 const revision=Number(row.revision),failed=row.failed||row.overdue===true;
 if(metadataOnly||revision===Number(seen))return {revision,failed,data:null};
 const slot='golden/'+symbol;
 const data=await cachedSnapshot(slot,row.revision);
 if(data)return {revision,failed,data};
 // The writer may have advanced during the read. Always pair data with its own revision.
 const [snapshot]=await sql`SELECT revision,failed,refresh_at < now()-interval '90 seconds' AS overdue,payload
   FROM sc_golden_shared WHERE symbol=${symbol}`;
 if(!snapshot)throw Error('Missing Golden row');
 const decoded=unpack(snapshot.payload);
 if(decoded)await rememberSnapshot(slot,snapshot.revision,snapshot.payload);
 return {revision:Number(snapshot.revision),failed:snapshot.failed||snapshot.overdue===true,data:decoded};
}
