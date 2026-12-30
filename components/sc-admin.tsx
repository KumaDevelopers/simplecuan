"use client";
import "./sc-accounts.css";
import AdminPassword from "./sc-admin-password";
import OrlenaAdmin from "./orlena-admin";

import { useEffect, useState, type FormEvent } from "react";
import { ChartNoAxesCombined, Radio, Users, MonitorSmartphone, RefreshCw, ChevronDown, MessageCircle, Eye, EyeOff, CheckCircle2, UserPlus, X } from "lucide-react";
import SupportPage from "./sc-support";
import RenewalAdmin from "./sc-renewal-admin";
import { accessDurations, getAccessDuration, type AccessDurationId } from "../lib/membership.mjs";
import PortalShell from "./sc-portal-shell";
import { isFomc, wibInputTime } from "../lib/high-impact-news.mjs";
import { PredictionContent, PredictionCounts, predictionLabels, siteRequest, type User, type Prediction, type PredictionFeed } from "./sc-shared";

const tabs = [{id:"orlena",label:"OrlenaBot",icon:MessageCircle}, { id: "prediksi", label: "Prediksi news", icon: ChartNoAxesCombined }, { id: "members", label: "Akun member", icon: Users }, { id: "support", label: "Chat Support", icon: MessageCircle }] as const;
type Tab = typeof tabs[number]["id"];
type Device = {id:string;label:string;location:string;first_seen_at:string;last_login_at:string|null;last_seen_at:string;active:boolean};
type Member = {password_available?:boolean;customer_name?:string|null;customer_email?:string|null;customer_phone?:string|null; membership_plan:string; membership_expires_at:string|null; expired:boolean; username: string; slot: number | null; device_limit:number; active_devices:number; devices:Device[]; created_at:string };
type NewsEvent = {currency:string;id:string;title:string;scheduledAt:number};
const deviceTime=(value:string)=>new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' WIB';

export default function Admin({ initialTab = "members", user }: { initialTab?: Tab; user:User }) {
  return <PortalShell user={user} section={initialTab} admin>
    <div className="sc-portal-title"><div><p>ADMINISTRASI</p><h1>{tabs.find(t=>t.id===initialTab)?.label}</h1></div><a href="/portal/beranda" className="outline">Portal member</a></div>
    {initialTab==="orlena"?<OrlenaAdmin/>:initialTab==="support" ? <SupportPage user={user}/> : <Editor key={initialTab} tab={initialTab}/>}{initialTab==="members"&&<RenewalAdmin/>}
  </PortalShell>;
}

function DeviceDetails({member,busy,save}:{member:Member;busy:boolean;save:(data:object)=>Promise<boolean>}) {
 const [limit,setLimit]=useState(String(member.device_limit));
 useEffect(()=>setLimit(String(member.device_limit)),[member.device_limit]);
 return <details className="sc-device-details">
  <summary><MonitorSmartphone size={18}/><b>{member.active_devices} / {member.device_limit} perangkat aktif</b><ChevronDown size={16}/></summary>
  <div className="sc-device-body">
   <form className="sc-device-limit" onSubmit={e=>{e.preventDefault();if(Number(limit)<member.active_devices&&!confirm('Batas baru akan mengeluarkan seluruh perangkat. Lanjutkan?'))return;void save({action:'device_limit',username:member.username,limit:Number(limit)});}}>
    <label>Batas perangkat<input type="number" min={1} max={3} required value={limit} onChange={e=>setLimit(e.target.value)}/></label><button className="outline" disabled={busy}>Simpan batas</button>
    <button className="outline sc-danger" type="button" disabled={busy||!member.active_devices} onClick={()=>{if(confirm('Keluarkan semua perangkat akun ini?'))void save({action:'logout_all',username:member.username});}}>Logout semua</button>
   </form>
   <div className="sc-device-list">{member.devices?.length?member.devices.map(d=><div className="sc-device-entry" key={d.id}>
    <div className="sc-device-label"><MonitorSmartphone size={21}/><div><b>{d.label}</b><small>{d.location||'Tidak tersedia'}</small></div><span className={d.active?'sc-device-status active':'sc-device-status'}>{d.active?'Aktif':'Nonaktif'}</span></div>
    <div className="sc-device-times"><div><small>Login terakhir</small><b>{d.last_login_at?deviceTime(d.last_login_at):'Belum berhasil'}</b></div><div><small>Aktivitas terakhir</small><b>{deviceTime(d.last_seen_at)}</b></div><div><small>Terdaftar</small><b>{deviceTime(d.first_seen_at)}</b></div></div>
   </div>):<p className="empty">Belum ada perangkat tercatat.</p>}</div>
   <small>Lokasi perkiraan dari koneksi internet. Satu perangkat dihitung dari cookie browser dan IP saat login. Maksimal tiga perangkat aktif per akun.</small>
  </div>
 </details>;
}

function MembershipDuration({member,busy,save}:{member:Member;busy:boolean;save:(data:object)=>Promise<boolean>}){
 const currentDuration=getAccessDuration(member.membership_plan);
 const [plan,setPlan]=useState<AccessDurationId>(currentDuration?.id??(member.membership_expires_at?'quarter':'lifetime'));
 useEffect(()=>{setPlan(getAccessDuration(member.membership_plan)?.id??(member.membership_expires_at?'quarter':'lifetime'));},[member.membership_plan,member.membership_expires_at]);
 return <div className="sc-admin-duration"><div><b>{member.expired?'Masa aktif habis':member.membership_expires_at?'Masa aktif berjalan':member.membership_plan==='legacy'?'Akun lama · tanpa batas':'Selamanya'}</b><small>{currentDuration&&member.membership_expires_at?currentDuration.name+' · ':''}{member.membership_expires_at?deviceTime(member.membership_expires_at):'Tidak ada tanggal kedaluwarsa'}</small></div><div className="row"><select aria-label="Durasi baru" value={plan} onChange={e=>setPlan(e.target.value as typeof plan)}>{accessDurations.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="outline" disabled={busy||member.slot===null} onClick={()=>{if(confirm('Atur ulang masa aktif akun mulai hari ini? Sisa durasi lama akan diganti.'))void save({action:'set_plan',username:member.username,plan});}}>Atur durasi</button></div></div>;
}


function PasswordInput(){
 const [show,setShow]=useState(false);
 return <div className="acu-create-password">
  <label htmlFor="acu-new-password">Kata sandi</label>
  <div className="acu-create-password-field">
   <input id="acu-new-password" type={show?"text":"password"} name="password" autoComplete="new-password" minLength={10} maxLength={128} required placeholder="Minimal 10 karakter" aria-describedby="acu-password-hint" autoCapitalize="none" spellCheck={false}/>
   <button className="acu-create-eye" type="button" aria-label={show?"Sembunyikan password":"Tampilkan password"} title={show?"Sembunyikan password":"Tampilkan password"} aria-pressed={show} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={20}/>:<Eye size={20}/>}</button>
  </div>
  <small id="acu-password-hint">10–128 karakter</small>
 </div>;
}
function Editor({ tab }: { tab: Tab }) {
  const [items, setItems] = useState<unknown[]>([]);
  const [counts, setCounts] = useState({valid: 0, failed: 0});
  const [serverTime, setServerTime] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resetUser, chooseReset] = useState("");
  const [passwordRevision, setPasswordRevision] = useState(0);
  const [news, setNews] = useState<NewsEvent[] | null>(null);
  const [newsId, setNewsId] = useState("");
  const [newsError, setNewsError] = useState("");
  const selectedNews = news?.find(event=>event.id===newsId);
  async function refreshNews() {
    setNewsError("");
    try {const result=await siteRequest<{events:NewsEvent[]}>("/api/admin/news-today");setNews(result.events);setNewsId(old=>result.events.some(e=>e.id===old)?old:result.events[0]?.id||"");}
    catch(e){setNews(null);setNewsId("");setNewsError((e as Error).message);}
  }
  useEffect(()=>{if(tab!=="prediksi")return;void refreshNews();const timer=setInterval(refreshNews,120000);return()=>clearInterval(timer);},[tab]);
  const endpoint = "/api/" + tab;
  const restoring = (items as Member[]).some(member => member.username === resetUser && member.slot === null);
  async function refresh() {
    if (tab === "prediksi") {
      const feed = await siteRequest<PredictionFeed>(endpoint);
      setItems(feed.items);
      setCounts({ valid: feed.valid, failed: feed.failed });
      setServerTime(Date.parse(feed.serverTime));
    } else {
      setItems(await siteRequest<unknown[]>(endpoint));
    }
  }
  useEffect(() => {
    refresh().catch(e => setError(e.message));
    if (tab !== "prediksi" && tab !== "members") return;
    const timer = setInterval(() => { void refresh().catch(() => {}); }, tab === "members" ? 30000 : 15000);
    const changed=()=>void refresh().catch(()=>{});
    if(tab==="members")window.addEventListener("sc-members-changed",changed);
    return () => {clearInterval(timer);window.removeEventListener("sc-members-changed",changed);};
  }, [endpoint]);

  async function mutate(data: object) {
    const change = data as {action?:string; username?:unknown};
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const result = await siteRequest<{ok?:boolean}>(endpoint, data);
      if (tab === "members" && result?.ok !== true) throw Error("Perubahan belum terkonfirmasi. Segarkan daftar akun.");
      setMessage(tab === "members" && change.action === "create" ? `Akun ${String(change.username).trim().toLowerCase()} berhasil dibuat!` : tab === "members" && change.action === "reset" ? "Password berhasil diganti!" : tab === "members" && change.action === "restore" ? "Akun berhasil diaktifkan kembali!" : "Perubahan tersimpan.");
      try { await refresh(); } catch { setError("Muat ulang halaman untuk memperbarui daftar."); }
      return true;
    } catch (failure) {
      setError((failure as Error).message);
      return false;
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (tab === "prediksi") {
      if (!selectedNews) {setError("Pilih rilis dari kalender.");return;}
      data.audience = data.publishPublic === "on" ? "public" : "member";
      delete data.publishPublic;
      data.eventId = selectedNews.id;
      data.releaseAt = new Date(selectedNews.scheduledAt*1000).toISOString();
      data.revealAt = String(data.revealAt) + "+07:00";
    }
    if (tab === "members") data.action = restoring ? "restore" : resetUser ? "reset" : "create";
    if (await mutate(data)) { form.reset(); setPasswordRevision(v=>v+1); chooseReset(""); }
  }

  const members = tab === "members" ? items as Member[] : [];
  return <>
    <form className={"panel sc-admin-form"+(tab==="members"?" acu-create-form":"")} key={resetUser} method="post" onSubmit={submit}>
      {tab==="members"?<div className="acu-create-head"><span className="acu-create-symbol"><UserPlus size={22}/></span><div><h2>{restoring?"Aktifkan akun kembali":resetUser?"Atur kata sandi baru":"Buat akun member"}</h2><p>{members.filter(m=>m.slot!==null).length} dari 10 slot aktif</p></div></div>:<h2>Tulis prediksi news</h2>}
      {tab === "prediksi" && <>
        <div className="sc-news-auto"><div className="row sc-news-auto-head"><div><b>Semua mata uang · High impact</b><small>Hari ini dan FOMC besok (WIB)</small></div><button type="button" className="outline" onClick={()=>void refreshNews()}><RefreshCw size={15}/> Segarkan</button></div>
          {newsError?<p role="alert" className="sc-error">{newsError}</p>:news===null?<p>Memuat agenda…</p>:!news.length?<p>Belum ada jadwal pasti.</p>:<label>Nama rilis<select name="eventId" value={newsId} onChange={e=>setNewsId(e.target.value)} required>{news.map(e=><option key={e.id} value={e.id}>{e.currency} · {e.title} · {wibInputTime(e.scheduledAt).replace('T',' ')} WIB</option>)}</select></label>}
        </div>
        <div className="fields">
          <label>Jadwal rilis data (WIB)<input type="datetime-local" name="releaseAt" value={selectedNews?wibInputTime(selectedNews.scheduledAt):""} readOnly required/></label>
          <label>Jam tayang prediksi (WIB)<input type="datetime-local" name="revealAt" key={newsId} defaultValue={selectedNews && isFomc(selectedNews) ? wibInputTime(Math.max(selectedNews.scheduledAt - 1800, Date.now()/1000)) : ""} required/></label>
          <label>Arah prediksi<select key={newsId} name="bias" required><option value="">Pilih arah</option>{Object.entries(predictionLabels(selectedNews?.currency)).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>

        </div>
        <label className="sc-publish-option"><input type="checkbox" name="publishPublic"/><span><b>Publikasikan juga ke landing page</b><small>Jika tidak dicentang, hanya member yang bisa melihat prediksi ini.</small></span></label>
        <label>Analisis (opsional)<textarea name="analysis" maxLength={4000} rows={5}/></label>
        <p className="note">Landing page hanya menampilkan prediksi publik terbaru yang masih aktif. Semua prediksi tersedia untuk member.</p>
      </>}
      {tab === "members" && <>
        <div className="fields acu-create-fields">
          <label>Username<input name="username" autoComplete="off" placeholder="Username member" minLength={3} maxLength={32} autoCapitalize="none" spellCheck={false} defaultValue={resetUser} readOnly={!!resetUser} pattern="[A-Za-z0-9_.\-]{3,32}" required/></label>
          <PasswordInput key={passwordRevision}/>
          {(!resetUser||restoring)&&<label>Durasi akses<select name="plan" defaultValue="quarter" required>{accessDurations.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
        </div>
      </>}
      <div className="row"><button className="solid" disabled={busy || (tab==="prediksi"&&!selectedNews)}>{tab==="members" ? busy ? "Menyimpan…" : resetUser ? "Simpan perubahan" : "Buat akun" : "Terbitkan"}</button>
      {resetUser && <button className="outline" type="button" onClick={() => chooseReset("")}>Batal</button>}</div>
      {tab==="members"&&<div className="acu-create-feedback" role="status" aria-live="polite">{message&&<div className="acu-create-success"><CheckCircle2 size={22}/><strong>{message}</strong><button type="button" aria-label="Tutup notifikasi" onClick={()=>setMessage("")}><X size={18}/></button></div>}</div>}
      {tab==="members"&&error&&<p className="acu-create-error" role="alert">{error}</p>}
    </form>
    {tab!=="members"&&<p className="sc-feedback" role="status">{message}</p>}
    {tab!=="members"&&error&&<p className="sc-error" role="alert">{error}</p>}
    {tab === "prediksi" && <PredictionCounts feed={counts}/>}
    <div className={"panel sc-admin-list"+(tab==="members"?" acu-list":"")}>
      {!items.length && <p className="empty">Belum ada entri.</p>}
      {tab === "prediksi" && (items as Prediction[]).map(prediction => {
        const gradable = !prediction.waiting && serverTime >= Date.parse(prediction.release_at);
        return <article key={prediction.id}><PredictionContent prediction={prediction} admin/>
          <label className="sc-publish-option"><input type="checkbox" checked={prediction.audience==="public"} disabled={busy} onChange={event=>void mutate({action:"audience",id:prediction.id,audience:event.target.checked?"public":"member"})}/><span>Publikasikan juga ke landing page</span></label>
          <div className="row sc-outcome-actions">
            <label>Arah prediksi<select disabled={busy} value={prediction.bias ?? ""} onChange={event=>{
              const bias = event.target.value;
              if (confirm(prediction.verdict ? "Ubah arah dan hapus penilaian lama? Nilai kembali setelah disimpan." : "Simpan perubahan arah prediksi?"))
                void mutate({action:"bias",id:prediction.id,bias});
            }}>
              <option value="" disabled>Pilih arah</option>
              {Object.entries(predictionLabels(prediction.title.match(/^\[([A-Z]{3})\]/)?.[1])).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>Hasil<select disabled={busy || !gradable} value={prediction.verdict ?? ""} onChange={event => void mutate({ action: "grade", id: prediction.id, verdict: event.target.value })}>
              <option value="">Belum dinilai</option><option value="valid">Valid</option><option value="failed">Gagal</option>
            </select></label>
            <button className="admin" disabled={busy} onClick={() => { if (confirm("Hapus prediksi ini?")) void mutate({ action: "delete", id: prediction.id }); }}>Hapus</button>
          </div>
        </article>;
      })}
      {members.map(member => <article id={"member-"+member.username} className="sc-member-card acu" key={member.username}><div className="sc-member-row">
        <div className="acu-person"><span className="acu-avatar">{member.username.slice(0,2).toUpperCase()}</span><div><div className="acu-line"><strong>{member.username}</strong><span className="acu-badge" data-state={!member.slot||member.expired?'expired':'completed'}>{!member.slot?'Dicabut':member.expired?'Kedaluwarsa':'Aktif'}</span></div><small>{[member.slot?'Slot '+member.slot:'',member.customer_name,member.customer_phone].filter(Boolean).join(' · ')}</small></div></div>
        {member.slot ? <div className="row">
          <button className="outline" disabled={busy} onClick={() => { chooseReset(member.username); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Ganti sandi</button>
          <button className="outline acu-danger" disabled={busy} onClick={() => { if (confirm("Cabut akses " + member.username + "?")) void mutate({ username: member.username, action: "revoke" }); }}>Cabut</button>
        </div> : <button className="outline" disabled={busy} onClick={() => { chooseReset(member.username); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Aktifkan</button>}
      </div><div className="acu-fields"><AdminPassword key={member.username+":"+member.password_available+":"+message} identity={member.username} available={!!member.password_available} endpoint="/api/members" payload={{action:"reveal_password",username:member.username}}/>
       <form className="acu-email" onSubmit={e=>{e.preventDefault();const email=new FormData(e.currentTarget).get("email");void mutate({action:"set_email",username:member.username,email})}}>
         <label>Email<input type="email" placeholder="Alamat email" name="email" key={member.customer_email??""} defaultValue={member.customer_email??""} required maxLength={120} /></label>
         <button className="outline" disabled={busy} type="submit">Simpan</button>
       </form></div><MembershipDuration member={member} busy={busy} save={mutate}/><DeviceDetails member={member} busy={busy} save={mutate}/>
      </article>)}
    </div>
  </>;
}
