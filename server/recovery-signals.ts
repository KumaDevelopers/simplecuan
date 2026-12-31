import { neon } from '@neondatabase/serverless';
import { database } from './member-auth';

// Only public market data and FX delivery use this database. Cut back only
// after the emergency journal and Telegram IDs have been reconciled.
export function recoveryEnabled(){
 return Boolean(process.env.SC_RECOVERY_DATABASE_URL);
}
export function signalDatabase(){
 const url=process.env.SC_RECOVERY_DATABASE_URL;
 return url ? neon(url) : database();
}
