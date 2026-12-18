"use client";
import OrlenaAdmin from "./orlena-admin";

import { useEffect, useState, type FormEvent } from "react";
import { ChartNoAxesCombined, Radio, Users, MonitorSmartphone, RefreshCw, ChevronDown, MessageCircle } from "lucide-react";
import SupportPage from "./sc-support";
import RenewalAdmin from "./sc-renewal-admin";
import { accessDurations, getAccessDuration, type AccessDurationId } from "../lib/membership.mjs";
import PortalShell from "./sc-portal-shell";
import { wibInputTime } from "../lib/high-impact-news.mjs";
import { PredictionContent, PredictionCounts, biasLabels, SignalContent, siteRequest, type User, type Signal, type Prediction, type PredictionFeed } from "./sc-shared";

const tabs = [{id:"orlena",label:"OrlenaBot",icon:MessageCircle}, { id: "signals", label: "Sinyal gratis", icon: Radio }, { id: "prediksi", label: "Prediksi news", icon: ChartNoAxesCombined }, { id: "members", label: "Akun member", icon: Users }, { id: "support", label: "Chat Support", icon: MessageCircle }] as const;
type Tab = typeof tabs[number]["id"];
type Device = {id:string;label:string;location:string;first_seen_at:string;last_login_at:string|null;last_seen_at:string;active:boolean};
type Member = {customer_name?:string|null;customer_email?:string|null;customer_phone?:string|null; membership_plan:string; membership_expires_at:string|null; expired:boolean; username: string; slot: number | null; device_limit:number; active_devices:number; devices:Device[]; created_at:string };
type NewsEvent = {id:string;title:string;scheduledAt:number};
const deviceTime=(value:string)=>new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' WIB';

export default function Admin({ initialTab = "signals", user }: { initialTab?: Tab; user:User }) {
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

function SignalResultForm({ signal, busy, save }: {
  signal: Signal; busy: boolean; save: (data: object) => Promise<boolean>;
}) {
  const [pips, setPips] = useState(signal.result_pips == null ? "" : String(Number(signal.result_pips)));
  return <form className="row sc-signal-result-form" method="post" onSubmit={event => {
    event.preventDefault();
    void save({ action: "result", id: signal.id, pips });
  }}>
    <label>Hasil (pips)<input inputMode="decimal" placeholder="+75 / -43 / 0" value={pips} maxLength={11}
      onChange={event => setPips(event.target.value)}/></label>
    <button className="outline" disabled={busy}>Simpan hasil</button>
  </form>;
}

function Editor({ tab }: { tab: Tab }) {
  const [items, setItems] = useState<unknown[]>([]);
  const [counts, setCounts] = useState({valid: 0, failed: 0});
  const [serverTime, setServerTime] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resetUser, chooseReset] = useState("");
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
    return () => clearInterval(timer);
  }, [endpoint]);

  async function mutate(data: object) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await siteRequest(endpoint, data);
      setMessage("Perubahan tersimpan.");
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
      if (!selectedNews) {setError("Pilih rilis USD high impact hari ini.");return;}
      data.audience = data.publishPublic === "on" ? "public" : "member";
      delete data.publishPublic;
      data.eventId = selectedNews.id;
      data.releaseAt = new Date(selectedNews.scheduledAt*1000).toISOString();
      data.revealAt = String(data.revealAt) + "+07:00";
    }
    if (tab === "members") data.action = restoring ? "restore" : resetUser ? "reset" : "create";
    if (await mutate(data)) { form.reset(); chooseReset(""); }
  }

  const members = tab === "members" ? items as Member[] : [];
  return <>
    <form className="panel sc-admin-form" key={resetUser} method="post" onSubmit={submit}>
      <h2>{tab === "signals" ? "Terbitkan sinyal gratis" : tab === "prediksi" ? "Tulis prediksi news" : restoring ? "Aktifkan akun kembali" : resetUser ? "Atur kata sandi baru" : "Buat akun member"}</h2>
      {tab === "signals" && <>
        <div className="fields">
          <label>Pair<input name="symbol" maxLength={20} placeholder="XAUUSD" required/></label>
          <label>Arah<select name="direction"><option>BUY</option><option>SELL</option></select></label>
          <label>Timeframe<select name="timeframe" defaultValue="M15">{["M1","M5","M15","M30","H1","H4","D1","W1"].map(frame => <option key={frame}>{frame}</option>)}</select></label>
          {(["entry","tp","sl"] as const).map(level => <label key={level}>{level==="entry" ? "Entry" : level.toUpperCase()}<input name={level} type="number" min="0.000000000001" step="any" required/></label>)}
        </div>
        <label>Catatan<textarea name="note" maxLength={1600} rows={3}/></label>
      </>}
      {tab === "prediksi" && <>
        <div className="sc-news-auto"><div className="row sc-news-auto-head"><div><b>USD · High impact</b><small>Rilis hari ini (WIB)</small></div><button type="button" className="outline" onClick={()=>void refreshNews()}><RefreshCw size={15}/> Segarkan</button></div>
          {newsError?<p role="alert" className="sc-error">{newsError}</p>:news===null?<p>Memuat agenda…</p>:!news.length?<p>Tidak ada rilis USD high impact dengan jadwal pasti hari ini.</p>:<label>Nama rilis<select name="eventId" value={newsId} onChange={e=>setNewsId(e.target.value)} required>{news.map(e=><option key={e.id} value={e.id}>{e.title} · {wibInputTime(e.scheduledAt).slice(11)} WIB</option>)}</select></label>}
        </div>
        <div className="fields">
          <label>Jadwal rilis data (WIB)<input type="datetime-local" name="releaseAt" value={selectedNews?wibInputTime(selectedNews.scheduledAt):""} readOnly required/></label>
          <label>Jam tayang prediksi (WIB)<input type="datetime-local" name="revealAt" required/></label>
          <label>Arah prediksi<select name="bias" required><option value="">Pilih arah</option>{Object.entries(biasLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>

        </div>
        <label className="sc-publish-option"><input type="checkbox" name="publishPublic"/><span><b>Publikasikan juga ke landing page</b><small>Jika tidak dicentang, hanya member yang bisa melihat prediksi ini.</small></span></label>
        <label>Analisis (opsional)<textarea name="analysis" maxLength={4000} rows={5}/></label>
        <p className="note">Landing page hanya menampilkan prediksi publik terbaru yang masih aktif. Semua prediksi tersedia untuk member.</p>
      </>}
      {tab === "members" && <>
        <p>{members.filter(m => m.slot !== null).length} dari 10 slot aktif</p>
        <div className="fields">
          <label>Username<input name="username" autoComplete="off" defaultValue={resetUser} readOnly={!!resetUser} pattern="[A-Za-z0-9_.\-]{3,32}" required/></label>
          <label>Kata sandi<input type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required/></label>
          {(!resetUser||restoring)&&<label>Durasi akses<select name="plan" defaultValue="quarter" required>{accessDurations.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
        </div>
      </>}
      <div className="row"><button className="solid" disabled={busy || (tab==="prediksi"&&!selectedNews)}>{tab==="members" ? "Simpan akun" : "Terbitkan"}</button>
      {resetUser && <button className="outline" type="button" onClick={() => chooseReset("")}>Batal</button>}</div>
    </form>
    <p className="sc-feedback" role="status">{message}</p>
    {error && <p className="sc-error" role="alert">{error}</p>}
    {tab === "prediksi" && <PredictionCounts feed={counts}/>}
    <div className="panel sc-admin-list">
      {!items.length && <p className="empty">Belum ada entri.</p>}
      {tab === "signals" && (items as Signal[]).map(signal => <article key={signal.id}><SignalContent signal={signal}/>
        <SignalResultForm signal={signal} busy={busy} save={mutate}/>
        <button className="admin" disabled={busy} onClick={() => { if (confirm("Hapus sinyal publik ini?")) void mutate({ action: "delete", id: signal.id }); }}>Hapus</button>
      </article>)}
      {tab === "prediksi" && (items as Prediction[]).map(prediction => {
        const gradable = !prediction.waiting && serverTime >= Date.parse(prediction.release_at);
        return <article key={prediction.id}><PredictionContent prediction={prediction} admin/>
          <label className="sc-publish-option"><input type="checkbox" checked={prediction.audience==="public"} disabled={busy} onChange={event=>void mutate({action:"audience",id:prediction.id,audience:event.target.checked?"public":"member"})}/><span>Publikasikan juga ke landing page</span></label>
          <div className="row sc-outcome-actions">
            <label>Hasil<select disabled={busy || !gradable} value={prediction.verdict ?? ""} onChange={event => void mutate({ action: "grade", id: prediction.id, verdict: event.target.value })}>
              <option value="">Belum dinilai</option><option value="valid">Valid</option><option value="failed">Gagal</option>
            </select></label>
            <button className="admin" disabled={busy} onClick={() => { if (confirm("Hapus prediksi ini?")) void mutate({ action: "delete", id: prediction.id }); }}>Hapus</button>
          </div>
        </article>;
      })}
      {members.map(member => <article className="sc-member-card" key={member.username}><div className="sc-member-row">
        <div><b>{member.username}</b><p>{member.slot ? "Slot " + member.slot : "Akses dicabut"}</p>{member.customer_name&&<small>{member.customer_name} · {member.customer_email} · {member.customer_phone}</small>}</div>
        {member.slot ? <div className="row">
          <button className="outline" disabled={busy} onClick={() => { chooseReset(member.username); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Ganti sandi</button>
          <button className="outline" disabled={busy} onClick={() => { if (confirm("Cabut akses " + member.username + "?")) void mutate({ username: member.username, action: "revoke" }); }}>Cabut</button>
        </div> : <button className="outline" disabled={busy} onClick={() => { chooseReset(member.username); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Aktifkan</button>}
      </div><MembershipDuration member={member} busy={busy} save={mutate}/><DeviceDetails member={member} busy={busy} save={mutate}/>
      </article>)}
    </div>
  </>;
}
