'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '../components/Logo.tsx';
import { photo } from '../components/ui.tsx';
import { CLIENTS, DEMO_PASSWORD, STAFF } from '../data/clients.ts';
import { useStore } from '../lib/store.tsx';

const DEMO = [...CLIENTS.slice(0, 3).map((c) => ({ email: c.email, name: c.contact, what: c.type })), { email: STAFF.email, name: STAFF.name, what: 'Knight Frank adviser' }];

export default function Login() {
  const s = useStore();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const who = email.trim().toLowerCase();
    const user = who === STAFF.email ? 'staff' : CLIENTS.find((c) => c.email === who)?.id;
    if (!user || password !== DEMO_PASSWORD) return setError('That email or password is not right. Please try again.');
    s.signIn(user);
    router.push(user === 'staff' ? '/admin' : '/dashboard');
  }

  return (
    <div className="login">
      <div className="pic" style={{ backgroundImage: `linear-gradient(0deg,rgba(24,22,22,.8),rgba(24,22,22,.35)),url("${photo('1512453979798-5ea266f8880c', 1600)}")` }}>
        <Logo />
        <div><h1>Global Investment Portal</h1><p style={{ fontSize: 18, marginTop: 14 }}>Private access for selected clients</p></div>
      </div>
      <form onSubmit={submit}>
        <h2>Sign in</h2>
        <label className="f">Email<input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="f">Password<input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="watch" role="alert">{error}</p>}
        <button className="btn" disabled={!s.ready}>Sign in</button>
        <div className="demo">
          <p className="small grey">Fictional demo accounts. Choose one:</p>
          {DEMO.map((d) => (
            <button type="button" key={d.email} onClick={() => { setEmail(d.email); setPassword(DEMO_PASSWORD); setError(''); }}><b style={{ fontWeight: 500 }}>{d.name}</b><span className="grey small">{d.what}</span></button>
          ))}
        </div>
        <p className="tiny grey">Design concept for a technical challenge. Not an official Knight Frank website.</p>
      </form>
    </div>
  );
}
