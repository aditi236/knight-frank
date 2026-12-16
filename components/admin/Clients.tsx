'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { matchesFor, nearMisses } from '../../lib/brief.ts';
import { money } from '../../lib/search.ts';
import { useStore } from '../../lib/store.tsx';
import type { Property } from '../../lib/types.ts';
import { detailsFor } from '../../lib/whatsapp.ts';
import { Badge, Icon } from '../Icon.tsx';
import { bg, ClientMark, day, shortClass } from '../ui.tsx';
import { KIND } from './WhatsApp.tsx';
import { DealRow, MatchDialog, People, tabLink, useUnsent, useWaiting } from './parts.tsx';

/** One client at a time: what to know before calling, what they want, what to offer and what they looked at. */
export function Clients() {
  const s = useStore();
  const router = useRouter();
  const asked = useSearchParams().get('client');
  const c = s.clients.find((x) => x.id === asked) ?? s.clients[0];
  const waiting = useWaiting(), left = useUnsent();
  const [offer, setOffer] = useState<string>();
  const [said, setSaid] = useState('');
  const k = c.criteria, first = c.contact.split(' ')[0];
  const { inbox } = waiting(c.id);
  const told = detailsFor(s.whatsapp, c.id);
  const full = matchesFor(c, s), near = nearMisses(c, s).slice(0, 5);
  const sent = s.picks.filter((x) => x.clientId === c.id);
  const deals = (ids: string[]) => ids.map((id) => s.properties.find((p) => p.id === id)).filter((p): p is Property => !!p);
  const countries = k.regions.flatMap((r) => k.countries?.[r] ?? []);
  const row = (p: Property) => {
    const pick = sent.find((x) => x.propertyId === p.id);
    return <li key={p.id}><DealRow p={p} c={c}>{pick ? <span className="tag clay">Sent {day(pick.at)}</span> : <button className="btn line slim" onClick={() => setOffer(p.id)}>Offer<span className="hide"> {p.name}</span></button>}</DealRow></li>;
  };
  const seen: [string, Property[], string][] = [['Saved', deals(s.shortlist[c.id] ?? []), 'Nothing saved yet'], ['Opened recently', deals(s.viewed[c.id] ?? []), 'Nothing opened yet'], ['Matches you sent', deals(sent.map((x) => x.propertyId)), 'None sent yet']];
  return (
    <>
      <h1 className="hide">Clients</h1>
      <div className="desk">
        <div className="slab"><h2>Clients</h2><People value={c.id} note={(x) => { const n = left(x); return n ? `${n} ${n === 1 ? 'match' : 'matches'} to send` : ''; }} count={(id) => { const w = waiting(id); return w.inbox + w.changes; }} onPick={(id) => { setSaid(''); router.push(tabLink('Clients', `&client=${id}`), { scroll: false }); }} /></div>
        <div className="stack" style={{ gap: 16 }}>
          <section className="slab" data-guide="brief">
            <div className="sender big"><ClientMark c={c} /><div><h2>{c.contact}</h2><p className="grey">{c.organisation} · {c.type}</p></div><button className="btn" data-guide="match" onClick={() => setOffer('')}>Send a match</button></div>
            {said && <p className="ok" role="status" style={{ marginTop: 14 }}>{said}</p>}
            <ul className="know">
              {inbox > 0 && <li><Badge name="chat" tone="rose" /><span><b>{inbox === 1 ? 'One request is' : `${inbox} requests are`} waiting for your answer</b></span><Link className="text" href={tabLink('Inbox')}>Open inbox</Link></li>}
              <li><Badge name="heart" /><span><b>Cares about {c.caresAbout.join(', ').toLowerCase().replace(/, ([^,]+)$/, ' and $1')}</b><small>Team: {c.team.map((t) => `${t.name}, ${t.role.toLowerCase()}`).join('; ')}</small></span></li>
            </ul>
          </section>
          {told.length > 0 && <section className="slab" data-guide="notes">
            <header className="told"><h2>Added from WhatsApp</h2><span className="tag clay"><Icon name="eye" size={16} />Staff only</span><Link className="text" href={tabLink('WhatsApp')}>See the messages</Link></header>
            <ul className="know">{told.map((d) => <li key={d.id}><Badge name={KIND[d.kind]} tone={d.patch && !d.decided ? 'rose' : 'clay'} /><span><b>{d.text}</b><small>{d.kind}, {day(d.at)}{d.decided === 'used' && ' · Used in the criteria'}</small></span>
              {d.patch && !d.decided ? <span className="row"><button className="btn line slim" onClick={() => s.decideDetail(d.id, 'used')}>Update criteria<span className="hide">: {d.text}</span></button><button className="text" onClick={() => s.decideDetail(d.id, 'note')}>Keep as a note<span className="hide">: {d.text}</span></button></span>
                : <button className="text" onClick={() => s.decideDetail(d.id, 'removed')}>Remove<span className="hide">: {d.text}</span></button>}</li>)}</ul>
          </section>}
          <section className="slab" data-guide="wants"><h2>What {first} wants</h2>
            <dl className="wants">
              <div><dt><Icon name="building" size={18} />Property</dt><dd>{k.assetClasses.map(shortClass).join(', ')}</dd></div>
              <div><dt><Icon name="globe" size={18} />Where</dt><dd>{k.regions.join(', ')}{countries.length > 0 && <small>{countries.join(', ')}</small>}</dd></div>
              <div><dt><Icon name="coins" size={18} />Price</dt><dd>{money(k.minPriceUsd, s.currency)} to {money(k.maxPriceUsd, s.currency)}</dd></div>
              <div><dt><Icon name="percent" size={18} />Net yield</dt><dd>{k.minYieldPct.toFixed(1)}% or more</dd></div>
              <div><dt><Icon name="key" size={18} />Tenure</dt><dd>{k.freeholdOnly ? 'Freehold only' : 'Any'}</dd></div>
              <div><dt><Icon name="target" size={18} />Strategy</dt><dd>{k.strategy}</dd></div>
            </dl>
          </section>
          <section className="slab" data-guide="offer"><h2>What to offer</h2>
            {full.length > 0 && <><h3>Meets everything</h3><ul className="deals">{full.map(row)}</ul></>}
            {near.length > 0 && <><h3>Misses by one, worth a call</h3><ul className="deals">{near.map(row)}</ul></>}
            {!full.length && !near.length && <p className="grey">Nothing live is close to these criteria today.</p>}
          </section>
          <section className="slab" data-guide="interest"><h2>What {first} looked at</h2>
            <div className="seen">{seen.map(([t, list, none]) => <div key={t}><h3>{t}</h3>{list.length ? <ul>{list.slice(0, 4).map((p) => <li key={p.id}><i style={p.images[0] ? bg(p.images[0], 120) : undefined} aria-hidden="true" /><span>{p.name}<small>{p.city}</small></span></li>)}</ul> : <p className="grey">{none}</p>}</div>)}</div>
          </section>
        </div>
      </div>
      {offer !== undefined && <MatchDialog c={c} property={offer} onClose={() => setOffer(undefined)} onSent={(t) => { setSaid(t); window.scrollTo({ top: 0 }); }} />}
    </>
  );
}
