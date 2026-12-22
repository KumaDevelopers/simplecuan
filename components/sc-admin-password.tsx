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
 return <div className="acu-secret"><small>Password</small>
 <div className="acu-value"><span>{available?(password??'••••••••••'):'Tidak tersimpan'}</span>
 {available&&<button type="button" className="acu-eye" disabled={busy} onClick={()=>void reveal()} aria-pressed={password!==null} aria-label={password===null?'Tampilkan password':'Sembunyikan password'}>{password===null?<Eye size={17}/>:<EyeOff size={17}/>}</button>}</div>
 {error&&<small role="alert">{error}</small>}</div>
}
