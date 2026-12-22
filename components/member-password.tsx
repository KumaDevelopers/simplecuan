"use client";
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Settings,LockKeyhole,Eye,EyeOff,X,CheckCircle2,AlertCircle,LoaderCircle} from 'lucide-react';
import './member-password.css';

const fields=[
 {name:'oldPassword',label:'Masukkan Password Lama',placeholder:'Password saat ini',autocomplete:'current-password'},
 {name:'newPassword',label:'Masukkan Password Baru',placeholder:'Password baru',autocomplete:'new-password'},
 {name:'confirmPassword',label:'Konfirmasi Password Baru',placeholder:'Ulangi password baru',autocomplete:'new-password'}
] as const;
type Field=typeof fields[number]['name'];
const blank={oldPassword:'',newPassword:'',confirmPassword:''};
export function MemberPassword({username,onOpen}:{username:string;onOpen?:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [values,setValues]=useState(blank),[visible,setVisible]=useState<Partial<Record<Field,boolean>>>({});
 const [error,setError]=useState(''),[invalid,setInvalid]=useState<Field|null>(null);
 const [busy,setBusy]=useState(false),[success,setSuccess]=useState(false);
 function reset(){setValues(blank);setVisible({});setError('');setInvalid(null);setSuccess(false)}
 function open(){reset();onOpen?.();dialog.current?.showModal()}
 function close(){if(!busy){dialog.current?.close();reset();trigger.current?.focus()}}
 useEffect(()=>()=>{dialog.current?.close()},[]);
 function fail(message:string,field?:Field){setError(message);setInvalid(field??null)}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||success)return;
  const {oldPassword,newPassword,confirmPassword}=values;
  if(!oldPassword){fail('Masukkan password lama.','oldPassword');return}
  if(newPassword.length<10||newPassword.length>128){fail('Password baru harus 10–128 karakter.','newPassword');return}
  if(newPassword===oldPassword){fail('Password baru harus berbeda dari password lama.','newPassword');return}
  if(confirmPassword!==newPassword){fail('Konfirmasi password baru tidak cocok.','confirmPassword');return}
  setError('');setInvalid(null);setBusy(true);
  try{
   const response=await fetch('/api/member/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values),cache:'no-store',signal:AbortSignal.timeout(20000)});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data?.ok){fail(data?.error||'Password gagal diubah. Coba lagi.',fields.find(f=>f.name===data?.field)?.name);return}
   setValues(blank);setVisible({});setSuccess(true);
  }catch{fail('Hasil perubahan belum dapat dikonfirmasi. Periksa koneksi, lalu pastikan password lama atau baru masih berlaku.')}
  finally{setBusy(false)}
 }
 return <>
  <button ref={trigger} type="button" className="sc-account-settings" title="Ubah password" aria-label="Pengaturan akun · Ubah password" onClick={open}><Settings size={19}/></button>
  <dialog ref={dialog} className="sc-password-dialog" aria-labelledby="sc-password-title" onCancel={e=>{e.preventDefault();close()}}>
   <div className="sc-pw-heading">
    <div className="sc-pw-symbol">{success?<CheckCircle2/>:<LockKeyhole/>}</div>
    <button className="sc-pw-close" type="button" aria-label="Tutup" onClick={close} disabled={busy}><X size={20}/></button>
    <h2 id="sc-password-title">{success?'Password berhasil diubah':'Ubah password'}</h2>
    <p>{success?'Password baru sudah aktif untuk akun kamu.':'Kelola keamanan akun '+username+'.'}</p>
   </div>
   {success?<div className="sc-pw-success">
    <div className="sc-pw-notice sc-pw-notice-ok" role="status"><CheckCircle2 size={20}/><div><strong>Berhasil!</strong><p>Gunakan password baru saat masuk berikutnya. Sesi perangkat lain telah diakhiri.</p></div></div>
    <button type="button" className="sc-pw-primary" onClick={close} autoFocus>Selesai</button>
   </div>:<form onSubmit={submit} className="sc-pw-form" noValidate>
    {fields.map(({name,label,placeholder,autocomplete})=><div key={name} className="sc-pw-field">
     <label htmlFor={'sc-pw-'+name}>{label}</label>
     <div className="sc-pw-input" data-invalid={invalid===name}>
      <LockKeyhole size={17} aria-hidden="true"/>
      <input id={'sc-pw-'+name} type={visible[name]?'text':'password'} name={name} placeholder={placeholder} autoComplete={autocomplete} value={values[name]} maxLength={name==='oldPassword'?512:128} required disabled={busy} aria-invalid={invalid===name} aria-describedby={name==='newPassword'?'sc-pw-hint':undefined} onChange={e=>{setValues(v=>({...v,[name]:e.target.value}));setInvalid(null);setError('')}}/>
      <button type="button" aria-label={(visible[name]?'Sembunyikan ':'Tampilkan ')+label.replace('Masukkan ','').toLowerCase()} aria-pressed={!!visible[name]} disabled={busy} onClick={()=>setVisible(v=>({...v,[name]:!v[name]}))}>{visible[name]?<EyeOff size={18}/>:<Eye size={18}/>}</button>
     </div>
     {name==='newPassword'&&<small id="sc-pw-hint">Minimal 10 karakter, gunakan password yang unik.</small>}
    </div>)}
    {error&&<div className="sc-pw-notice sc-pw-notice-error" role="alert"><AlertCircle size={19}/><p>{error}</p></div>}
    <div className="sc-pw-actions"><button type="button" className="sc-pw-secondary" onClick={close} disabled={busy}>Batal</button><button className="sc-pw-primary" type="submit" disabled={busy}>{busy?<><LoaderCircle className="sc-pw-spin" size={18}/> Menyimpan…</>:'Simpan password'}</button></div>
   </form>}
  </dialog>
 </>;
}
