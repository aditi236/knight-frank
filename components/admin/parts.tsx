'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { draftNote, matchesFor, missText } from '../../lib/brief.ts';
import { signalsOf } from '../../lib/describe.ts';
import { fit, money, priceUsd } from '../../lib/search.ts';
import { useStore } from '../../lib/store.tsx';
import type { Client, Property } from '../../lib/types.ts';
import { toReview } from '../../lib/whatsapp.ts';
import { bg, ClientMark, Dialog, shortClass } from '../ui.tsx';

const TABS = ['Inbox', 'Clients', 'Properties', 'WhatsApp', 'Agent activity'] as const;
export type Tab = (typeof TABS)[number];
const key = (t: Tab) => t.split(' ')[0].toLowerCase();
/** Each tab has its own address, so Back and refresh work. */
export const tabLink = (t: Tab, more = '') => `/admin?tab=${key(t)}${more}`;
export const useTab = (): Tab => { const t = useSearchParams().get('tab'); return TABS.find((x) => key(x) === t) ?? 'Inbox'; };

/** What is waiting for the adviser, for one client or for everyone. */
export function useWaiting() {
  const s = useStore();
  return (id?: string) => ({
    inbox: s.enquiries.filter((e) => !e.reply && (!id || e.clientId === id)).length + s.access.filter((a) => a.status === 'requested' && (!id || a.clientId === id)).length,
    changes: s.clients.filter((c) => !id || c.id === id).reduce((n, c) => n + toReview(s.whatsapp, c.id).length, 0),
  });
}

/** How many full matches a client has not been sent yet. */
export function useUnsent() {
  const s = useStore();
  return (c: Client) => matchesFor(c, s).filter((p) => !s.picks.some((k) => k.clientId === c.id && k.propertyId === p.id)).length;
}

/** The adviser's tabs in the top bar, with a count where something is waiting. */
export function AdminTabs() {
  const tab = useTab();
  const { inbox, changes } = useWaiting()();
  const count: Partial<Record<Tab, number>> = { Inbox: inbox, Clients: changes };
  return TABS.map((t) => <Link key={t} data-guide={`tab-${t}`} href={tabLink(t)} aria-current={t === tab ? 'page' : undefined}>{t}{!!count[t] && <span className="count">{count[t]}<span className="hide"> waiting</span></span>}</Link>);
}

export function People({ value, onPick, count, note }: { value: string; onPick: (id: string) => void; count: (id: string) => number; note?: (c: Client) => string }) {
  const { clients } = useStore();
  return (
    <div className="folk" data-guide="people" role="group" aria-label="Clients">{clients.map((c) => (
      <button key={c.id} aria-pressed={c.id === value} onClick={() => onPick(c.id)}><ClientMark c={c} /><span><b>{c.contact}</b><small>{c.organisation}</small>{note?.(c) && <small className="grn">{note(c)}</small>}</span>{count(c.id) > 0 && <i className="count">{count(c.id)}<span className="hide"> waiting</span></i>}</button>
    ))}</div>
  );
}

/** One property on one line, with how it fits a client and something to do. */
export function DealRow({ p, c, children }: { p: Property; c: Client; children?: ReactNode }) {
  const { currency } = useStore();
  const f = fit(p, c.criteria);
  return (
    <div className="deal">
      <i className="pic" style={p.images[0] ? bg(p.images[0], 240) : undefined} aria-hidden="true" />
      <span className="who2"><b>{p.name}</b><small>{p.city} · {shortClass(p.assetClass)}</small><small className={f.full ? 'grn' : 'amb'}>{f.full ? 'Meets all 5 criteria' : f.near ? `Misses one: ${missText(p, c, currency)}` : `Meets ${f.met} of 5 criteria`}</small></span>
      <span className="fig"><b>{money(priceUsd(p), currency)}</b><small>Price</small></span><span className="fig"><b>{p.netYieldPct.toFixed(1)}%</b><small>Yield</small></span>
      {children}
    </div>
  );
}

/** Sends a property to a client with a note. It opens over any tab, so the adviser does not lose their place. */
export function MatchDialog({ c, property = '', onClose, onSent }: { c: Client; property?: string; onClose: () => void; onSent: (text: string) => void }) {
  const s = useStore();
  // Drafts use the property as the client sees it, so nothing confidential slips in
  const draftOf = (id: string) => { const deals = s.dealsFor(c.id), p = deals.find((x) => x.id === id); return p ? draftNote(p, c, signalsOf(c, deals, s), s.currency) : ''; };
  const [pick, setPick] = useState(property);
  const [draft, setDraft] = useState(() => draftOf(property));
  const [note, setNote] = useState(draft);
  const p = s.properties.find((x) => x.id === pick);
  const met = (x: Property) => fit(x, c.criteria).met;
  const first = c.contact.split(' ')[0];
  const choose = (id: string) => { const d = draftOf(id); setPick(id); setDraft(d); setNote(d); };
  return (
    <Dialog title={`Send ${first} a match`} onClose={onClose}>
      <form className="stack" style={{ gap: 18 }} onSubmit={(e) => { e.preventDefault(); if (!p || !note.trim()) return; s.addPick({ clientId: c.id, propertyId: pick, note: note.trim() }, note.trim() !== draft.trim()); onSent(`${p.name} was sent to ${c.contact}.`); onClose(); }}>
        <label className="f">Property<select required value={pick} onChange={(e) => choose(e.target.value)}><option value="">Choose a property</option>{s.properties.filter((x) => x.status === 'live').sort((a, b) => met(b) - met(a)).map((x) => <option key={x.id} value={x.id}>{x.name}, {x.city} (meets {met(x)} of 5)</option>)}</select></label>
        {p && <DealRow p={p} c={c} />}
        {p?.confidential && <p className="watch">This sale is confidential. Keep the property&rsquo;s name out of your note.</p>}
        <label className="f">{draft ? 'Your note. Drafted by Adviser Assistant, edit it as you like.' : 'Your note'}<textarea required style={{ minHeight: 140 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Choose a property and a first draft will appear here" /></label>
        <div className="row"><button className="btn" disabled={!p || !note.trim()}>Send to {first}</button><button type="button" className="btn plain" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}
