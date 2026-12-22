"use client";
import {useEffect,useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
import {siteRequest} from './sc-shared';
export default function AdminPassword({available,endpoint,payload,identity}:{available:boolean;endpoint:string;payload:object;identity:string}){
 const [password,setPassword]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{setPassword(null);setError('')},[identity,available]);
 useEffect(()=>{if(password===null)return;const timer=setTimeout(()=>setPassword(null),30000);return()=>clearTimeout(timer)},[password]);
 async function reveal(){
  if(password!==null){setPassword(null);return}
  setBusy(true);setError('');
  try{const response=await siteRequest<{password:string}>(endpoint,payload);setPassword(response.password)}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <div className="sc-admin-password"><div className="row"><span>Password</span><code style={{overflowWrap:'anywhere',whiteSpace:'pre-wrap'}}>{available?(password??'••••••••••'):'Belum tersedia'}</code>{available&&<button type="button" className="outline" disabled={busy} onClick={()=>void reveal()} aria-label={password===null?'Tampilkan password':'Sembunyikan password'}>{password===null?<Eye size={15}/>:<EyeOff size={15}/>} {password===null?'Lihat':'Sembunyikan'}</button>}</div>{error&&<small role="alert">{error}</small>}{!available&&<small>Password lama tidak dapat dibaca. Pastikan SC_MEMBER_PASSWORD_KEY sudah disetel, lalu gunakan ganti sandi jika perlu.</small>}</div>
}
