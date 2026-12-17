'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../components/Icon.tsx';
import { Logo } from '../components/Logo.tsx';
import { photo } from '../components/ui.tsx';
import { CLIENTS, DEMO_PASSWORD, STAFF } from '../data/clients.ts';
import { useStore } from '../lib/store.tsx';

const DEMO = CLIENTS.slice(0, 3).map((c) => ({ email: c.email, name: c.contact, what: c.type }));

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

  const account = (d: { email: string; name: string; what: string }) => <button type="button" key={d.email} aria-pressed={email === d.email} onClick={() => { setEmail(d.email); setPassword(DEMO_PASSWORD); setError(''); }}><b>{d.name}</b><small>{d.what}</small></button>;
  return (
    <div className="login">
      <div className="pic" style={{ backgroundImage: `linear-gradient(0deg,rgba(24,22,22,.8),rgba(24,22,22,.35)),url("${photo('1512453979798-5ea266f8880c', 1600)}")` }}>
        <Logo />
        <h1>Global Investment Portal</h1>
      </div>
      <form onSubmit={submit}>
        <h2>Sign in</h2>
        <label className="f">Email<input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="f">Password<input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="watch" role="alert">{error}</p>}
        <button className="btn" disabled={!s.ready}>Sign in</button>
        <div className="demo">
          <p><b>Fictional demo accounts. Choose one:</b><small>Contains sample data, for demonstration purposes only.</small></p>
          <div role="group" aria-labelledby="as-client"><h3 id="as-client"><Icon name="building" size={18} />Client</h3><div className="three">{DEMO.map(account)}</div></div>
          <div role="group" aria-labelledby="as-admin" className="boss"><h3 id="as-admin"><Icon name="key" size={18} />Admin</h3>{account({ email: STAFF.email, name: STAFF.name, what: 'Manages properties and clients' })}</div>
        </div>
      </form>
    </div>
  );
}
