"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, CandlestickChart, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import { Brand, ThemeToggle, siteRequest, type User } from "./sc-shared";

function MarketIllustration() {
  const candles = [[28,122,35,1],[54,105,43,1],[80,115,30,0],[106,83,47,1],[132,68,42,1],[158,91,32,0],[184,54,46,1],[210,39,37,1],[236,60,32,0],[262,29,44,1],[288,19,32,1]];
  return <svg className="sc-login-illustration" viewBox="0 0 340 205" aria-hidden="true">
    <defs><linearGradient id="login-chart-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#80d6ae" stopOpacity=".18"/><stop offset="1" stopColor="#80d6ae" stopOpacity="0"/></linearGradient></defs>
    {[30,70,110,150,190].map(y=><path key={y} d={`M8 ${y}H332`} stroke="#c3e9d2" strokeOpacity=".13" strokeDasharray="3 5"/>)}
    <path d="M8 160L41 143L72 151L103 115L135 103L165 120L199 81L231 60L257 77L289 39L332 24V197H8Z" fill="url(#login-chart-fill)"/>
    <path d="M8 160L41 143L72 151L103 115L135 103L165 120L199 81L231 60L257 77L289 39L332 24" fill="none" stroke="#a7e2bc" strokeOpacity=".7" strokeWidth="1.5" strokeDasharray="4 5"/>
    {candles.map(([x,y,h,up])=><g key={x} stroke={up ? "#a6e8ba" : "#d2a39a"} fill={up ? "#91d5aa" : "#ba8a84"}><path d={`M${x} ${y-10}v${h+20}`} strokeWidth="1.4"/><rect x={x-5} y={y} width="10" height={h} rx="2" stroke="none"/></g>)}
    <circle cx="332" cy="24" r="4" fill="#c3f1d1"/><circle cx="332" cy="24" r="9" fill="#c3f1d1" opacity=".15"/>
  </svg>;
}

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const { user } = await siteRequest<{ user: User }>("/api/session", Object.fromEntries(form));
      const next = new URLSearchParams(location.search).get("next");
      const chart = next && /^\/chart(?:\?[^\r\n#]*)?$/.test(next) ? next : null;
      location.assign(chart || (user.role === "admin" ? "/admin" : "/chart"));
    } catch (error) {
      setMessage((error as Error).message);
      setBusy(false);
    }
  }

  return <div className="sc sc-login sc-login-v2">
    <header><div className="wrap row"><Brand/><div className="row sc-login-nav"><a href="/" className="sc-back"><ArrowLeft size={17}/> Beranda</a><ThemeToggle/></div></div></header>
    <main className="wrap sc-login-main">
      <div className="sc-login-shell">
        <aside className="sc-login-visual" aria-label="Tentang SimpleCuan">
          <span className="sc-login-kicker"><span/> WORKSPACE TRADING</span>
          <h2>Lebih siap<br/> membaca <em>pasar.</em></h2>
          <p>Pantau pergerakan harga, sinyal trading, dan agenda ekonomi dalam satu tempat.</p>
          <div className="sc-login-chart-art"><div className="sc-login-chart-label"><CandlestickChart size={17}/> Analisis pasar <span>Ilustrasi</span></div><MarketIllustration/></div>
          <div className="sc-login-features"><span><CandlestickChart size={17}/> Chart &amp; sinyal</span><span><CalendarDays size={17}/> Kalender ekonomi</span></div>
        </aside>
        <div className="sc-login-card">
          <div className="sc-login-welcome"><div className="sc-icon"><LockKeyhole size={22}/></div><span>AKSES MEMBER</span></div>
          <h1>Selamat datang!</h1>
          <p>Masuk dengan akun SimpleCuan untuk melanjutkan.</p>
          <form method="post" onSubmit={submit} aria-busy={busy}>
            <label htmlFor="sc-username">Username</label>
            <div className="sc-login-field"><UserRound size={18}/><input id="sc-username" name="username" autoComplete="username" placeholder="Masukkan username" required maxLength={32} autoCapitalize="none" spellCheck={false}/></div>
            <label htmlFor="sc-password">Kata sandi</label>
            <div className="sc-login-field"><LockKeyhole size={18}/><input id="sc-password" type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" placeholder="Masukkan kata sandi" maxLength={512} required/><button type="button" className="sc-password-toggle" aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div>
            {message && <p role="alert" className="sc-error">{message}</p>}
            <button className="solid" type="submit" disabled={busy}>{busy ? <><LoaderCircle className="sc-login-spinner" size={18}/> Memeriksa akun…</> : <>Masuk <ArrowRight size={19}/></>}</button>
          </form>
          <div className="sc-login-member"><span>Belum memiliki akun?</span><a href="/#member">Lihat akses member <ArrowRight size={15}/></a></div>
          <div className="sc-login-security"><ShieldCheck size={16}/> Login untuk member dan admin</div>
        </div>
      </div>
      <div className="sc-login-footer"><span>© {new Date().getFullYear()} SimpleCuan</span><a href="/">Kembali ke beranda</a></div>
    </main>
  </div>;
}
