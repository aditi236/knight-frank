'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../lib/store.tsx';
import type { WaDetail } from '../../lib/types.ts';
import { marked } from '../../lib/whatsapp.ts';
import { Icon, type IconName } from '../Icon.tsx';
import { ClientMark, day } from '../ui.tsx';
import { tabLink } from './parts.tsx';

export const KIND: Record<WaDetail['kind'], IconName> = { Criteria: 'sliders', Budget: 'coins', Timing: 'calendar', Decision: 'key', Preference: 'heart', Documents: 'file', Contact: 'chat' };

/**
 * Advisers talk to the agent only in WhatsApp. This page shows what it took from each message and where it went.
 * Clients are never told about it.
 */
export function WhatsApp() {
  const s = useStore();
  // A new message plays in three steps: 1 it arrives, 2 the details are found, then they are added
  const [play, setPlay] = useState<{ id: string; step: 1 | 2 }>();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const next = s.whatsapp.find((m) => !m.added);
  const start = () => {
    if (!next || play) return;
    setPlay({ id: next.id, step: 1 });
    timers.current = [setTimeout(() => setPlay({ id: next.id, step: 2 }), 1500), setTimeout(() => { s.addFromWhatsApp(next.id); setPlay(undefined); }, 3200)];
  };
  const added = s.whatsapp.filter((m) => m.added), useful = added.filter((m) => m.clientId);
  const shown = s.whatsapp.filter((m) => m.added || m.id === play?.id).map((m, i) => ({ m, i })).sort((a, b) => Number(a.m.added) - Number(b.m.added) || b.m.at.localeCompare(a.m.at) || a.i - b.i).map((x) => x.m);
  const records = new Set(useful.map((m) => m.clientId)).size;
  const one = (n: number, a: string, b: string) => (n === 1 ? a : b);
  return (
    <>
      <div className="deskhead"><div><h1>WhatsApp agent</h1><p className="grey">You message the agent in WhatsApp. It adds what it learns to the client’s record. Clients are not told. This is a simulation.</p></div>{(next || play) && <button className="btn" disabled={!!play} onClick={start}>{play ? 'Reading the message…' : 'Play a new message'}</button>}</div>
      <ol className="flow" data-guide="funnel">
        <li><span><b>{added.length}</b>{one(added.length, 'message read', 'messages read')}</span>Sent by you in WhatsApp</li>
        <li><span><b>{useful.length}</b>with client information</span>The rest is left out</li>
        <li><span><b>{records}</b>{one(records, 'client record updated', 'client records updated')}</span>Seen by your team only</li>
      </ol>
      <ul className="pipe" data-guide="pipeline" aria-live="polite">{shown.map((m) => {
        const step = m.added ? 3 : play!.step, c = s.clients.find((x) => x.id === m.clientId), n = m.details.length;
        return (
          <li key={m.id}>
            <div className="say"><p className={`msg ${m.added ? '' : 'come'}`}>{step > 1 ? marked(m).map((x, i) => (x.used ? <mark key={i}>{x.text}</mark> : x.text)) : m.text}<small>You, {day(m.at)}</small></p></div>
            <span className="go"><Icon name="arrow" size={26} /></span>
            {step < 2 ? <p className="soft">The agent is reading…</p> : n ? <ul className={`found ${m.added ? '' : 'come'}`}>{m.details.map((d) => <li key={d.id}><Icon name={KIND[d.kind]} size={20} /><span>{d.text}<small>{d.kind}</small></span></li>)}</ul> : <p className="soft">No client information</p>}
            <span className="go"><Icon name="arrow" size={26} /></span>
            {step < 3 ? <p className="soft">{step === 2 && 'Adding to the record…'}</p> : c ? <Link className="into" href={tabLink('Clients', `&client=${c.id}`)}><ClientMark c={c} /><span><b>{c.contact}</b><small>{n} {one(n, 'detail', 'details')} added</small></span></Link> : <p className="soft">Nothing added</p>}
          </li>
        );
      })}</ul>
    </>
  );
}
