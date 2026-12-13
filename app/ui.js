'use client';
/* Küçük arayüz yardımcıları (pilot için bilerek sade) */
import { useEffect, useState } from 'react';

export const fmtDT = iso => new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const errText = e => (e && (e.message || e.error_description)) || String(e);
export const ask = async ({ title, body }) => window.confirm(`${title}\n\n${body || ''}`);

let host;
export function toast(msg, { error } = {}) {
  if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('role', 'status'); document.body.appendChild(host); }
  const el = document.createElement('div');
  el.className = 'toast' + (error ? ' bad' : ''); el.textContent = msg; host.appendChild(el);
  setTimeout(() => el.remove(), error ? 6000 : 3000);
}

export const Field = ({ label, hint, children }) => (<label className="field"><span className="lbl">{label}</span>{children}{hint && <span className="meta">{hint}</span>}</label>);
export const Msg = ({ children }) => (children ? <p className="msg" role="alert">{children}</p> : null);
export const Loading = () => <p className="meta">Yükleniyor…</p>;
export const Empty = ({ title, children }) => (<div className="card"><strong>{title}</strong><p className="meta">{children}</p></div>);
export const Segmented = ({ label, value, onChange, options }) => (
  <div className="seg" role="group" aria-label={label}>{options.map(([k, l]) => <button type="button" key={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}</div>);
export const SearchBox = ({ value, onChange, label }) => <input className="search" type="search" placeholder={label} aria-label={label} value={value} onChange={e => onChange(e.target.value)} />;
