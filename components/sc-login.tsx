"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, KeyRound } from "lucide-react";
import { Brand, ThemeToggle, siteRequest, type User } from "./sc-shared";

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

  return <div className="sc sc-login"><header><div className="wrap row"><Brand/><ThemeToggle/></div></header>
    <main className="wrap">
      <a className="sc-back" href="/"><ArrowLeft size={17}/> Beranda</a>
      <div className="sc-login-card">
        <div className="sc-icon"><KeyRound size={23}/></div>
        <h1>Masuk SimpleCuan</h1>
        <p>Gunakan akun member atau admin.</p>
        <form method="post" onSubmit={submit}>
          <label>Username<input name="username" autoComplete="username" required maxLength={32}/></label>
          <label>Kata sandi<input type="password" name="password" autoComplete="current-password" maxLength={512} required/></label>
          <button className="solid" disabled={busy}>{busy ? "Memeriksa akun…" : "Masuk"} <ArrowRight size={18}/></button>
          {message && <p role="alert" className="sc-error">{message}</p>}
        </form>
        <a className="sc-back" href="/#member">Lihat akses member</a>
      </div>
    </main>
  </div>;
}
