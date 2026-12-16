'use client';
import Link from 'next/link';
import { useState } from 'react';
import { BackLink } from '../../components/Back.tsx';
import { change, kindOf, leaseYear, Ring, slug, splitBy } from '../../components/DashboardParts.tsx';
import { Badge, Icon } from '../../components/Icon.tsx';
import { bg, EnquiryDialog, Shell, Tip } from '../../components/ui.tsx';
import { money } from '../../lib/search.ts';
import { today, useStore } from '../../lib/store.tsx';
import type { Holding } from '../../lib/types.ts';

export default function PortfolioPage() {
  return <Shell side="client"><Portfolio /></Shell>;
}

/** Everything the client owns: current value, income, breakdown and lease expiries. */
function Portfolio() {
  const { client, currency } = useStore();
  const [draft, setDraft] = useState<string>();
  const list = client!.portfolio;
  const ask = draft !== undefined && <EnquiryDialog draft={draft} onClose={() => setDraft(undefined)} />;
  if (!list.length) return (
    <div className="wrap folio">
      <BackLink fallback="/dashboard" />
      <div className="empty"><h1>My portfolio</h1><p className="grey">No properties have been added yet. Layla can add the properties you own, so you can follow its value, income and leases here.</p><div className="row"><button className="btn" onClick={() => setDraft('Please could you add the properties I own to my portfolio?')}>Ask Layla to add them</button><Link className="btn line" href="/portal">See properties for sale</Link></div></div>
      {ask}
    </div>
  );

  const sum = (k: 'valueUsd' | 'paidUsd' | 'incomeUsd') => list.reduce((n, h) => n + h[k], 0);
  const value = sum('valueUsd'), paid = sum('paidUsd'), gain = value - paid;
  const pct = (part: number, whole: number) => `${((part / whole) * 100).toFixed(1)}%`;
  const inRing = (usd: number, name: string) => { const [n, unit] = money(usd, currency).split(' ').reverse(); return <>{n}<small>{unit ? `${unit} ${name}` : name}</small></>; };
  const cities = [...new Set(list.map((h) => h.city))];

  const now = Number(today().slice(0, 4));
  const leases = [...list].sort((a, b) => leaseYear(a) - leaseYear(b));
  const last = Math.max(now + 4, leaseYear(leases.at(-1)!));
  const soon = (h: Holding) => leaseYear(h) <= now + 1;
  const next = leases[0];

  return (
    <div className="wrap folio">
      <BackLink fallback="/dashboard" />
      <div className="head"><div><h1>My portfolio</h1><p>{list.length} {list.length === 1 ? 'property' : 'properties'} in {cities.join(', ').replace(/, ([^,]+)$/, ' and $1')}. Sample figures.</p></div><button className="btn" onClick={() => setDraft('I would like to talk about my portfolio.')}><Icon name="chat" size={20} />Talk to Layla</button></div>

      <dl className="kpis" data-guide="worth">
        <div><dt>Current value</dt><dd>{money(value, currency)}</dd><small>Purchase price {money(paid, currency)}</small></div>
        <div><dt><Tip text="The current value of your properties, minus their purchase price.">Change in value</Tip></dt><dd className={gain < 0 ? 'down' : 'up'}>{change(gain, currency)}</dd><small>{gain < 0 ? '−' : '+'}{pct(Math.abs(gain), paid)}</small></div>
        <div><dt>Income a year</dt><dd>{money(sum('incomeUsd'), currency)}</dd><small>From all your properties</small></div>
        <div><dt><Tip text="Yearly income divided by the current value of the properties.">Yield</Tip></dt><dd>{pct(sum('incomeUsd'), value)}</dd><small>Income as a share of value</small></div>
      </dl>

      <div className="folio2">
        <section className="slab" data-guide="split"><h2>Portfolio breakdown</h2>
          <div className="spread">
            <div><h3>By asset class</h3><Ring size={150} parts={splitBy(list, (h) => kindOf(h.assetClass))} label={inRing(value, 'total')} show={(name, usd) => inRing(usd, name)} /></div>
            <div><h3>By region</h3><Ring size={150} parts={splitBy(list, (h) => h.region)} label={inRing(value, 'total')} show={(name, usd) => inRing(usd, name)} /></div>
          </div>
        </section>
        <section className="slab" data-guide="leases"><h2>Lease expiries</h2>
          <ul className="leases">{leases.map((h) => (
            <li key={h.name} className={soon(h) ? 'soon' : ''}><span>{h.name}</span><i aria-hidden="true"><b style={{ width: `${Math.max(4, ((leaseYear(h) - now) / (last - now)) * 100)}%` }} /></i><em>{leaseYear(h)}</em></li>
          ))}</ul>
          <div className="nudge"><Badge name="calendar" tone={soon(next) ? 'rose' : 'clay'} /><p><b>{next.name} is next, in {leaseYear(next)}.</b> {soon(next) ? 'Consider reviewing your options.' : 'No action is needed yet.'}</p><button className="text" onClick={() => setDraft(`${next.name} in ${next.city} has leases ending in ${leaseYear(next)}. Please could we talk about the options?`)}>Ask Layla</button></div>
        </section>
      </div>

      <section data-guide="owned"><h2>Your properties</h2>
        <div className="holds">{[...list].sort((a, b) => b.valueUsd - a.valueUsd).map((h) => {
          const g = h.valueUsd - h.paidUsd;
          return (
            <article key={h.name} id={slug(h.name)} className="hold">
              <div className="pic" role="img" aria-label="Illustrative photograph" style={bg(h.image, 800)} />
              <div className="body">
                <header><div><h3>{h.name}</h3><p className="grey"><Icon name="pin" size={16} />{h.city} · {kindOf(h.assetClass)}</p></div><span className={`tag ${g < 0 ? 'amber' : ''}`}>{change(g, currency)} change in value</span></header>
                <dl>
                  <div><dt>Purchase price</dt><dd>{money(h.paidUsd, currency)}</dd></div>
                  <div><dt>Current value</dt><dd>{money(h.valueUsd, currency)}</dd></div>
                  <div><dt>Income a year</dt><dd>{money(h.incomeUsd, currency)}</dd></div>
                  <div><dt>Yield</dt><dd>{pct(h.incomeUsd, h.valueUsd)}</dd></div>
                  <div><dt>{h.leaseExpiry.startsWith('Operator') ? 'Operator until' : 'Lease expiry'}</dt><dd className={soon(h) ? 'down' : ''}>{leaseYear(h)}</dd></div>
                </dl>
                <button className="text" onClick={() => setDraft(`I have a question about ${h.name} in ${h.city}.`)}>Ask Layla about this property</button>
              </div>
            </article>
          );
        })}</div>
      </section>
      {ask}
    </div>
  );
}
