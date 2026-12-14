import { createHash, randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { adminConfig, hasAdminSession } from "./admin-auth";
import { deviceLabel, approximateLocation } from "../lib/member-device.mjs";
const secure=process.env.NODE_ENV==='production';
export const memberCookieName=secure?'__Host-simplecuan':'simplecuan';
const sessionSeconds=7*86400;
const deviceCookieName=secure?'__Host-simplecuan-device':'simplecuan-device';
export type Identity={username:string;role:'admin'|'member'};
export type SessionState={user:Identity|null;reason:string|null;expiresAt:string|null;plan:string|null};
export function database(){const url=process.env.DATABASE_URL;return url?neon(url):null;}
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
const validToken=(token?:string)=>token&&/^[a-f0-9]{64}$/.test(token);
const empty=(reason:string|null=null):SessionState=>({user:null,reason,expiresAt:null,plan:null});
export async function sessionState(request:{cookies:Pick<NextRequest['cookies'],'get'>}):Promise<SessionState>{
 const config=adminConfig();if(config&&await hasAdminSession(request,config))return {user:{username:'admin',role:'admin'},reason:null,expiresAt:null,plan:null};
 const token=request.cookies.get(memberCookieName)?.value;if(!token||!validToken(token))return empty();
 const sql=database();if(!sql)throw Error('Database unavailable');
 const [m]=await sql`SELECT m.username,m.slot,m.membership_plan,m.membership_expires_at,s.revoked_reason,s.expires_at>now() AS valid_session,(m.membership_expires_at IS NOT NULL AND m.membership_expires_at<=now()) AS expired FROM sc_member_sessions s JOIN sc_members m ON m.username=s.username WHERE s.id_hash=${digest(token)} AND s.device_hash IS NOT NULL`;
 if(!m)return empty('ended');
 if(m.revoked_reason)return empty(String(m.revoked_reason));
 if(m.slot===null)return empty('revoked');
 if(!m.valid_session)return empty('ended');
 return {user:{username:String(m.username),role:'member'},reason:m.expired?'expired':null,expiresAt:m.membership_expires_at?new Date(m.membership_expires_at).toISOString():null,plan:String(m.membership_plan)};
}
export async function identity(request:{cookies:Pick<NextRequest['cookies'],'get'>}):Promise<Identity|null>{const s=await sessionState(request);return s.reason?null:s.user;}
export async function pageSession(){try{return await sessionState({cookies:await cookies()});}catch{return empty();}}
export async function pageIdentity(){const s=await pageSession();return s.reason?null:s.user;}
export async function memberDenied(request:NextRequest){try{const s=await sessionState(request);if(s.user&&!s.reason)return null;return Response.json({error:s.reason==='expired'?'Masa aktif akun telah habis. Perpanjang paket.':'Masuk dengan akun member.',reason:s.reason},{status:s.reason==='expired'?403:401,headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'Sesi belum bisa diperiksa.'},{status:503,headers:{'Cache-Control':'no-store'}});}}
export async function openMemberSession(sql:NonNullable<ReturnType<typeof database>>,username:string,hash:string,request:NextRequest){
 const token=randomBytes(32).toString('hex'),existing=request.cookies.get(deviceCookieName)?.value,device=existing&&validToken(existing)?existing:randomBytes(32).toString('hex');
 const label=deviceLabel(request.headers.get('user-agent')||''),location=approximateLocation(request.headers);
 const [row]=await sql`SELECT sc_open_member_device(${username},${hash},${digest(device)},${label},${location},${digest(token)},${sessionSeconds}) AS status`;
 return {status:String(row?.status||'invalid'),token,device};
}
export async function touchMemberDevice(request:NextRequest){const token=request.cookies.get(memberCookieName)?.value,sql=database();if(!sql||!token||!validToken(token))return;await sql`UPDATE sc_member_devices d SET last_seen_at=now(),location_label=${approximateLocation(request.headers)} FROM sc_member_sessions s WHERE s.id_hash=${digest(token)} AND s.expires_at>now() AND s.revoked_reason IS NULL AND d.username=s.username AND d.device_hash=s.device_hash AND d.last_seen_at<now()-interval '45 seconds'`;}
export function deviceCookie(response:NextResponse,device:string){response.cookies.set(deviceCookieName,device,{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:365*86400});return response;}
export async function closeMemberSession(request:NextRequest){const token=request.cookies.get(memberCookieName)?.value,sql=database();if(sql&&token&&validToken(token))await sql`DELETE FROM sc_member_sessions WHERE id_hash=${digest(token)}`;}
export function memberCookie(response:NextResponse,token=''){response.cookies.set(memberCookieName,token,{httpOnly:true,secure,sameSite:'lax',path:'/',maxAge:token?sessionSeconds:0});return response;}
