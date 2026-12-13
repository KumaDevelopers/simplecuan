"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChartNoAxesCombined, LogOut, Radio, Users } from "lucide-react";
import { Brand, PredictionContent, PredictionCounts, biasLabels, SignalContent, ThemeToggle, siteRequest, type Signal, type Prediction, type PredictionFeed } from "./sc-shared";

const tabs = [{ id: "signals", label: "Sinyal gratis", icon: Radio }, { id: "prediksi", label: "Prediksi news", icon: ChartNoAxesCombined }, { id: "members", label: "Akun member", icon: Users }] as const;
type Tab = typeof tabs[number]["id"];
type Member = { username: string; slot: number | null };

export default function Admin({ initialTab = "signals" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  return <div className="sc sc-admin"><header><div className="wrap row"><Brand/>
    <div className="row"><a className="outline" href="/chart">Chart</a><ThemeToggle/><button title="Keluar" aria-label="Keluar" className="sc-theme" onClick={() => siteRequest("/api/session", undefined, "DELETE").finally(() => location.assign("/"))}><LogOut size={18}/></button></div>
  </div></header><main className="wrap">
    <h1>Panel Admin</h1>
    <div className="row filters sc-tabs" aria-label="Menu admin">{tabs.map(({id,label,icon: Icon}) =>
      <button className="row" key={id} aria-pressed={tab===id} onClick={() => setTab(id)}><Icon size={18}/>{label}</button>
    )}</div>
    <Editor key={tab} tab={tab}/>
  </main></div>;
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
    if (tab !== "prediksi") return;
    const timer = setInterval(() => { void refresh().catch(() => {}); }, 15000);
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
      data.releaseAt = String(data.releaseAt) + "+07:00";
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
        <label>Nama rilis<input name="title" maxLength={100} placeholder="CPI Amerika Serikat" required/></label>
        <div className="fields">
          <label>Jadwal rilis data (WIB)<input type="datetime-local" name="releaseAt" required/></label>
          <label>Jam tayang prediksi (WIB)<input type="datetime-local" name="revealAt" required/></label>
          <label>Arah prediksi<select name="bias" required><option value="">Pilih arah</option>{Object.entries(biasLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Akses<select name="audience"><option value="public">Publik</option><option value="member">Khusus member</option></select></label>
        </div>
        <label>Analisis (opsional)<textarea name="analysis" maxLength={4000} rows={5}/></label>
        <p className="note">Prediksi publik baru menggantikan kartu publik sebelumnya. Riwayat dan hasil masih bisa dikelola di sini.</p>
      </>}
      {tab === "members" && <>
        <p>{members.filter(m => m.slot !== null).length} dari 10 slot aktif</p>
        <div className="fields">
          <label>Username<input name="username" autoComplete="off" defaultValue={resetUser} readOnly={!!resetUser} pattern="[A-Za-z0-9_.\-]{3,32}" required/></label>
          <label>Kata sandi<input type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128} required/></label>
        </div>
      </>}
      <div className="row"><button className="solid" disabled={busy}>{tab==="members" ? "Simpan akun" : "Terbitkan"}</button>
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
          <div className="row sc-outcome-actions">
            <label>Hasil<select disabled={busy || !gradable} value={prediction.verdict ?? ""} onChange={event => void mutate({ action: "grade", id: prediction.id, verdict: event.target.value })}>
              <option value="">Belum dinilai</option><option value="valid">Valid</option><option value="failed">Gagal</option>
            </select></label>
            <button className="admin" disabled={busy} onClick={() => { if (confirm("Hapus prediksi ini?")) void mutate({ action: "delete", id: prediction.id }); }}>Hapus</button>
          </div>
        </article>;
      })}
      {members.map(member => <article className="sc-member-row" key={member.username}>
        <div><b>{member.username}</b><p>{member.slot ? "Slot " + member.slot : "Akses dicabut"}</p></div>
        {member.slot ? <div className="row">
          <button className="outline" disabled={busy} onClick={() => { chooseReset(member.username); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Ganti sandi</button>
          <button className="outline" disabled={busy} onClick={() => { if (confirm("Cabut akses " + member.username + "?")) void mutate({ username: member.username, action: "revoke" }); }}>Cabut</button>
        </div> : <button className="outline" disabled={busy} onClick={() => { chooseReset(member.username); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Aktifkan</button>}
      </article>)}
    </div>
  </>;
}
