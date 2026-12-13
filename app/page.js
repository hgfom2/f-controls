'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { CheckinScreen } from './checkin';
import { KayitScreen } from './kayit';
import { Loading, Msg, Segmented } from './ui';

function Login() {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) setErr('E-posta veya parola hatalı.');
    setBusy(false);
  };
  return (<main className="login"><form onSubmit={go} className="card">
    <h1>Check-in Kontrol</h1><p className="meta">Pilot uygulama. Hesaplar Supabase panelinden açılır.</p>
    <label className="field"><span className="lbl">E-posta</span><input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label className="field"><span className="lbl">Parola</span><input type="password" autoComplete="current-password" required value={pw} onChange={e => setPw(e.target.value)} /></label>
    <Msg>{err}</Msg><button className="btn" disabled={busy}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</button>
  </form></main>);
}

export default function Page() {
  const [session, setSession] = useState(undefined);
  const [mode, setMode] = useState('kayit');
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <main className="wrap"><Loading /></main>;
  if (!session) return <Login />;
  return (<main className="wrap">
    <header className="top"><h1>Check-in Kontrol <small>pilot</small></h1>
      <span className="meta">{session.user.email} <button type="button" className="btn ghost sm" onClick={() => supabase.auth.signOut()}>Çıkış</button></span></header>
    <div className="toolbar"><Segmented label="Kontrol türü" value={mode} onChange={setMode} options={[['kayit', 'Kayıt belgesi kontrolü'], ['voucher', 'Voucher kontrolü']]} /></div>
    {mode === 'kayit' ? <KayitScreen c={{ user: session.user }} /> : <CheckinScreen c={{ user: session.user }} />}
  </main>);
}
