'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { fit, incomeUsd, money, priceUsd } from '../lib/search.ts';
import { useStore } from '../lib/store.tsx';
import type { Client, Currency, Property } from '../lib/types.ts';
import { sizeLabel } from '../lib/describe.ts';
import { AssistantPanel, useAssistant } from './Assistant.tsx';
import { arrive, startAt } from './Back.tsx';
import { DeskAgent } from './admin/DeskAgent.tsx';
import { AdminTabs } from './admin/parts.tsx';
import { Guide } from './Guide.tsx';
import { AdviserPhoto, Icon } from './Icon.tsx';
import { Bell } from './News.tsx';
import { Logo } from './Logo.tsx';

export const photo = (id: string, w = 800) => (id.startsWith('data:') ? id : `https://images.unsplash.com/photo-${id}?w=${w}&q=75&fit=crop`);
export const bg = (id: string, w?: number) => ({ backgroundImage: `url("${photo(id, w)}")` });
export const day = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
export const shortClass = (c: string) => (c.startsWith('Industrial') ? 'Industrial, logistics and data' : c);
export const size = (p: Property) => (p.sizeSqm == null ? 'Not provided' : `${p.sizeSqm.toLocaleString('en-GB')} sq m`);

/** Simple made-up marks, standing in for each client's real logo. */
const MARKS: Record<string, string> = {
  C1: 'M12 12h24v24H12zM24 7l17 17-17 17L7 24z', C2: 'M6 34h36M6 34C12 16 36 16 42 34M15 34V24M24 34V20M33 34V24', C3: 'M5 37 19 13l8 13 5-7 11 18z', C4: 'M14 27a10 10 0 0 1 20 0M6 27h36M11 34h26M17 41h14',
  C5: 'M8 17 24 8l16 9zM13 21v14M24 21v14M35 21v14M8 39h32', C6: 'M24 7a17 17 0 1 0 0 34 17 17 0 0 0 0-34zM24 7c-11 9-11 25 0 34 11-9 11-25 0-34zM7 24h34',
};
export function ClientMark({ c }: { c: Client }) {
  return <div className="mono" style={{ background: c.colour }}><svg viewBox="0 0 48 48" role="img" aria-label={`${c.organisation} sample logo`}><path d={MARKS[c.id]} /></svg></div>;
}

/** Header, sample-data notice and footer. Sends anyone not signed in, or on the wrong side, to the right place. */
export function Shell({ side, children }: { side: 'client' | 'staff'; children: ReactNode }) {
  const s = useStore();
  const router = useRouter();
  const path = usePathname();
  const chat = useAssistant();
  const [guide, setGuide] = useState<'first' | 'asked'>();
  const help = useRef<HTMLButtonElement>(null);
  const { setOpen } = chat;
  const { sawGuide } = s;
  const closeGuide = useCallback(() => { setGuide(undefined); help.current?.focus(); }, []);
  const clear = useCallback(() => { setOpen(false); setGuide(undefined); }, [setOpen]);
  const allowed = s.ready && (side === 'staff' ? s.user === 'staff' : !!s.client);
  useEffect(() => {
    if (s.ready && !allowed) router.replace(s.user === 'staff' ? '/admin' : s.client ? '/dashboard' : '/');
  }, [s.ready, allowed, s.user, s.client, router]);
  // Back links need to know which pages the client came through
  useEffect(() => { if (allowed && side === 'client') arrive(path); }, [allowed, side, path]);
  // It opens by itself once for each person, on their first page
  const first = allowed && (path === '/dashboard' || path === '/admin') && !s.guideSeen.includes(s.user!);
  useEffect(() => { if (first) { setGuide('first'); sawGuide(); } }, [first, sawGuide]);
  // The guide and the assistant share the same space, so only one is open
  useEffect(() => { if (chat.open) setGuide(undefined); }, [chat.open]);
  if (!allowed) return <div className="page" aria-busy="true" />;
  const tabs = side === 'client' ? [['/dashboard', 'My dashboard'], ['/portal', 'Investment portal']] : [['/admin', 'Knight Frank admin']];
  const reset = () => confirm('All properties, people and figures here are sample data. Reset the demo to its starting point?') && s.reset();
  const here = (h: string) => path.startsWith(h) || (h === '/dashboard' && path === '/portfolio') || (h === '/portal' && /^\/(property|compare)/.test(path));
  return (
    <div className={`page ${guide ? 'guided' : ''} ${path === '/dashboard' ? 'onescreen' : ''} ${side === 'staff' ? 'staff' : ''}`}>
      {s.saveError && <p className="sample" role="alert"><b>This browser is out of space, so recent changes will not be kept.</b></p>}
      <header className="top dark">
        <div className="wrap">
          <Link className="logo" href={tabs[0][0]} aria-label="Knight Frank, go to start"><Logo /></Link>
          <nav className="tabs" aria-label="Main" data-guide="tabs">
            {side === 'staff' ? <Suspense><AdminTabs /></Suspense> : tabs.map(([h, t]) => <Link key={h} href={h} onClick={startAt(h)} aria-current={here(h) ? 'page' : undefined}>{t}</Link>)}
          </nav>
          <div className="tools">
            <button className="sampletag" title="All properties, people and figures are sample data. Press to reset the demo" onClick={reset}>Sample data</button>
            <CurrencySelect />
            {s.client ? <ClientMark c={s.client} /> : <AdviserPhoto size={36} />}
            {s.client && <Bell onOpen={clear} />}
            <button ref={help} className="helpbtn" aria-label="Help: what each section does" title="What each section does" aria-expanded={!!guide} onClick={() => { if (guide) return closeGuide(); setOpen(false); setGuide('asked'); }}>?</button>
            <button onClick={() => { s.signOut(); router.push('/'); }}>Sign out</button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="dark"><div className="wrap"><Logo /><p>Design concept for a technical challenge, not a live Knight Frank service. All properties, people and figures are sample data, and photos are illustrative. <button className="resetlink" onClick={reset}>Reset demo</button><br /> Currency conversions use fixed illustrative rates, set on 15 December 2026. Net yield is yearly net income divided by asking price. It is not the same as total return.</p></div></footer>
      {guide && <Guide side={side} focus={guide === 'asked'} onClose={closeGuide} />}
      {side === 'client' ? <AssistantPanel /> : <DeskAgent />}
    </div>
  );
}

/** A term with a plain explanation, shown when pointed at, pressed or reached with the keyboard. */
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  const id = useId();
  return <span className="tip" tabIndex={0} aria-describedby={id}>{children}<span role="tooltip" id={id}>{text}</span></span>;
}
export const YIELD = 'Yearly income divided by the price. A $100m property that earns $7m a year has a 7% net yield.';

export function CurrencySelect() {
  const s = useStore();
  return (
    <select className="cur" data-guide="currency" aria-label="Show prices in" value={s.currency} onChange={(e) => s.setCurrency(e.target.value as Currency)}>
      {['USD', 'EUR', 'GBP', 'AED'].map((c) => <option key={c}>{c}</option>)}
    </select>
  );
}

export function Dialog({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} className={wide ? 'wide' : ''} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="dlg"><header><h2 id={id}>{title}</h2><button className="close" aria-label="Close" onClick={onClose}>×</button></header>{children}</div>
    </dialog>
  );
}

/** The one action the assistant can prepare. The client always reads it and presses Send. */
export function EnquiryDialog({ property, draft, onClose }: { property?: Property; draft?: string; onClose: () => void }) {
  const s = useStore();
  const [sent, setSent] = useState(false);
  const topic = property ? `${property.name}, ${property.city}` : 'a general question';
  const [message, setMessage] = useState(draft ?? (property ? `I would like to know more about ${property.name} in ${property.city}. Please could we arrange a call?` : ''));
  if (sent) return (
    <Dialog title="Your enquiry has been sent" onClose={onClose}>
      <p>Layla Haddad will reply here in your portal. You will see it at the top of your dashboard.</p>
      <div className="row"><button className="btn" onClick={onClose}>Done</button><Link className="text" href="/dashboard?open=activity" onClick={onClose}>See my enquiries</Link></div>
    </Dialog>
  );
  return (
    <Dialog title={property ? 'Enquire about this property' : 'Send an enquiry'} onClose={onClose}>
      <div className="says"><AdviserPhoto size={56} /><span><b>Layla Haddad</b><br /><span className="grey">{property ? `About ${topic}` : 'Your adviser'}</span></span></div>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (message.trim()) { s.enquire({ topic, message: message.trim(), propertyId: property?.id }); setSent(true); } }}>
        <label className="f">Your message<textarea required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="For example: I would like to talk about hotels in Dubai." /></label>
        <p className="small grey">Please read it before you send it. Your adviser will also see your criteria and shortlist.</p>
        <div className="row"><button className="btn">Send enquiry</button><button type="button" className="btn plain" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}

export function Heart({ p }: { p: Property }) {
  const s = useStore();
  const on = (s.shortlist[s.user!] ?? []).includes(p.id);
  return (
    <button className="heart" aria-pressed={on} aria-label={`${on ? 'Remove from' : 'Add to'} shortlist: ${p.name}`} onClick={() => s.toggleSaved(p.id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.5c0 6.2-8.5 11.1-8.5 11.1Z" /></svg>
    </button>
  );
}

/** How many of the client's 5 criteria a property meets, in a word or two. */
export function FitTag({ p }: { p: Property }) {
  const { client } = useStore();
  if (!client) return null;
  const f = fit(p, client.criteria);
  return <span className={`fitb ${f.full ? '' : 'part'}`} title={f.full ? 'Meets all 5 of your criteria' : `Misses: ${f.missed.join(', ').toLowerCase()}`}>{f.full ? <><Icon name="check" size={15} />Full match</> : <>{f.met} of 5{f.missed.length === 1 && `, misses ${f.missed[0].toLowerCase()}`}</>}</span>;
}

export function Card({ p, why, because, picked, onPick }: { p: Property; because?: string; why?: 'fit' | 'pick'; picked?: boolean; onPick?: () => void }) {
  const s = useStore();
  const note = s.picks.find((x) => x.clientId === s.client?.id && x.propertyId === p.id);
  const isNew = s.updates.some((u) => u.clientId === s.client?.id && u.propertyId === p.id && !u.read);
  return (
    <article className={`card ${picked ? 'picked' : ''}`}>
      <div className="ph">
        <i style={bg(p.images[0])} aria-hidden="true" />
        <div className="flags"><FitTag p={p} />{isNew && <span className="tag red">Updated</span>}{p.confidential && <span className="tag amber">Confidential</span>}</div>
        <div className="over"><h3><Link href={`/property/${p.id}`}>{p.name}</Link></h3><p><Icon name="pin" size={15} />{p.city}, {p.country}</p></div>
      </div>
      <Heart p={p} />
      <div className="in2">
        <dl className="nums">
          <div><dt>Price</dt><dd>{money(priceUsd(p), s.currency)}</dd></div>
          <div><dt>Net yield</dt><dd className="hot">{p.netYieldPct.toFixed(1)}%</dd></div>
          <div><dt>Income a year</dt><dd>{money(incomeUsd(p), s.currency)}</dd></div>
        </dl>
        <p className="desc">{p.highlight}</p>
        {why === 'pick' && note && <p className="why pick"><b>Layla says:</b> {note.note}</p>}
        {why === 'fit' && because && <p className="because"><Icon name="spark" size={16} />{because}</p>}
        <p className="bits">{shortClass(p.assetClass)}, {p.propertyType.toLowerCase()}</p>
        <div className="foot"><span>{p.tenure} · {p.sizeSqm == null ? 'Size not provided' : `${size(p)} ${sizeLabel(p)}`}</span>{onPick && <label><input type="checkbox" checked={!!picked} onChange={onPick} />Compare<span className="hide"> {p.name}</span></label>}</div>
      </div>
    </article>
  );
}

export function Checks({ legend, options, value, onChange }: { legend: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset><legend>{legend}</legend><div className="checks">
      {options.map((o) => <label key={o}><input type="checkbox" checked={value.includes(o)} onChange={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])} />{shortClass(o)}</label>)}
    </div></fieldset>
  );
}
