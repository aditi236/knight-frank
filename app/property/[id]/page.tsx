'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { bg, Card, day, EnquiryDialog, Heart, Shell, shortClass, size, Tip, YIELD } from '../../../components/ui.tsx';
import { fit, incomeUsd, money, priceUsd, USD_PER } from '../../../lib/search.ts';
import { highlightsOf, sizeLabel, summaryOf } from '../../../lib/describe.ts';
import { BackLink } from '../../../components/Back.tsx';
import { AdviserPhoto, Badge, Icon, type IconName } from '../../../components/Icon.tsx';
import { useMemorandum } from '../../../components/Memo.tsx';
import { useStore } from '../../../lib/store.tsx';

export default function PropertyPage() {
  return <Shell side="client"><Detail /></Shell>;
}

function Detail() {
  const s = useStore();
  const memo = useMemorandum();
  const { id } = useParams<{ id: string }>();
  const [asking, setAsking] = useState(false);
  const p = s.deals.find((x) => x.id === id);
  const { markViewed } = s;
  const exists = !!p;
  useEffect(() => { if (exists) markViewed(id); }, [id, exists, markViewed]);
  if (!p) return <div className="wrap band"><div className="empty"><h2>This property is not available</h2><p className="grey">It may have been sold or withdrawn.</p><Link className="btn" href="/portal">Back to the investment portal</Link></div></div>;

  const c = s.client!.criteria;
  const f = fit(p, c);
  const access = s.access.find((a) => a.clientId === s.client!.id && a.propertyId === id);
  const locked = p.confidential && access?.status !== 'approved';
  const pickNote = s.picks.find((k) => k.clientId === s.client!.id && k.propertyId === id);
  const similar = s.deals.filter((x) => x.id !== id && x.assetClass === p.assetClass && !x.confidential).sort((a, b) => Number(b.region === p.region) - Number(a.region === p.region) || Math.abs(a.netYieldPct - p.netYieldPct) - Math.abs(b.netYieldPct - p.netYieldPct)).slice(0, 3);
  const reason: Record<string, string> = {
    Region: p.region, 'Asset class': p.assetClass, Price: `${money(priceUsd(p), s.currency)} against ${money(c.minPriceUsd, s.currency)} to ${money(c.maxPriceUsd, s.currency)}`,
    Yield: `${p.netYieldPct.toFixed(1)}% against ${c.minYieldPct.toFixed(1)}% or more`, Tenure: `${p.tenure}${c.freeholdOnly ? ', you asked for freehold' : ''}`,
  };
  const x = p.extra;
  // A label, its icon, the figure, and a bar where the figure is a share of 100%
  const facts: [string, IconName, string | null, number | null][] = [
    ['Occupancy', 'building', x.occupancyPct == null ? null : `${x.occupancyPct}%`, x.occupancyPct],
    ['Average lease left', 'calendar', x.averageLeaseYears == null ? null : `${x.averageLeaseYears} years`, null],
    ['Largest tenant', 'pie', x.largestTenantPct == null ? null : `${x.largestTenantPct}% of income`, x.largestTenantPct],
    [`Size (${sizeLabel(p)})`, 'area', p.sizeSqm == null ? null : size(p), null],
  ];

  return (
    <div className="wrap propage">
      <BackLink fallback="/portal" />
      <div className="ptitle">
        <div><h1>{p.name}</h1><p><Icon name="pin" size={18} />{p.city}, {p.country}</p></div>
        <div className="row" style={{ gap: 8 }}>{p.confidential && <span className="tag amber">Confidential</span>}<span className="tag">{shortClass(p.assetClass)}, {p.propertyType.toLowerCase()}</span><span className="tag">{p.tenure}</span><span className="tag">{p.actingFor}</span></div>
      </div>
      <div className="hero">
        <div className="shots"><div className={`gallery ${p.images.length === 2 ? 'two' : p.images.length < 2 ? 'one' : ''}`}>{p.images.slice(0, 3).map((id, i) => <div key={id} role="img" aria-label="Illustrative photograph" style={bg(id, i ? 700 : 1500)} />)}</div><Heart p={p} /></div>
        <aside className="slab deal1">
          <dl data-guide="figures">
            <div className="price"><dt>Asking price</dt><dd>{money(priceUsd(p), s.currency)}</dd></div>
            <div className="three"><div><dt><Tip text={YIELD}>Net yield</Tip></dt><dd className="hot">{p.netYieldPct.toFixed(1)}%</dd></div><div><dt>Income a year</dt><dd>{money(incomeUsd(p), s.currency)}</dd></div><div><dt>Your criteria</dt><dd>{f.met} of 5</dd></div></div>
          </dl>
          <div className="stack" data-guide="next">
            <button className="btn" onClick={() => setAsking(true)}>Enquire about this property</button>
            {locked ? (access ? <p className="watch">You asked for access on {day(access.at)}. Layla will let you know on your dashboard.</p>
              : <><button className="btn line" onClick={() => s.requestAccess(p.id)}>Accept NDA and request access</button><p className="tiny grey">Preview: this stands in for signing a real confidentiality agreement (NDA).</p></>)
              : <button className="btn line withicon" disabled={memo.busy} onClick={() => memo.download(p.id)}><Icon name="download" size={19} />Download memorandum</button>}
            <Link className="btn plain" href={`/compare?ids=${[p.id, ...(s.shortlist[s.client!.id] ?? []).filter((y) => y !== p.id)].slice(0, 4).join(',')}`}>Compare with my shortlist</Link>
          </div>
          <div className="says"><AdviserPhoto size={46} /><span><b>Layla Haddad</b><small>Your adviser answers your enquiries</small></span></div>
        </aside>
      </div>
      <div className="under">
        <div className="stack">
          <section className="slab" data-guide="summary"><h2>Investment summary</h2>
            <p className="lead">{summaryOf(p, s.deals, s.currency)}</p>
            <ul className="strong">{highlightsOf(p, s.deals, s.currency).map((h) => <li key={h}><Icon name="check" size={19} /><span>{h}</span></li>)}</ul>
            <p className="watch"><Icon name="eye" size={20} /><span><b>Worth checking:</b> {p.watchPoint}.</span></p>
          </section>
          <section className="slab"><h2>Building and leases</h2>
            <dl className="tiles">{facts.map(([k, icon, v, bar]) => <div key={k}><dt><Icon name={icon} size={18} />{k}</dt><dd className={v ? '' : 'none'}>{v ?? 'Not provided'}{bar != null && <span className="meter" aria-hidden="true"><b style={{ width: `${bar}%` }} /></span>}</dd></div>)}</dl>
            <p className="tiny grey" style={{ marginTop: 14 }}>Source: {p.figuresFrom}, {day(p.figuresDate)}.{p.currency !== s.currency && ` Original price ${p.currency} ${(p.askingPrice / 1e6).toLocaleString('en-GB')}m, converted at an illustrative rate, set on 15 December 2026, of ${(USD_PER[p.currency] / USD_PER[s.currency]).toPrecision(3)}.`} Net yield is yearly net income divided by price, not total return.</p>
          </section>
        </div>
        <div className="stack">
          {pickNote && <section className="slab note"><AdviserPhoto size={46} /><p><b>Layla says:</b> {pickNote.note}</p></section>}
          <section className="slab" data-guide="fit"><h2>Meets {f.met} of your 5 criteria</h2>
            <div className="five" aria-hidden="true">{Object.values(f.tests).map((ok, i) => <i key={i} className={ok ? '' : 'no'} />)}</div>
            <ul className="fits">{Object.entries(f.tests).map(([k, ok]) => <li key={k}>{ok ? <Badge name="check" tone="green" /> : <i className="badge sand" aria-hidden="true">–</i>}<span><b>{k}{ok ? '' : ' (missed)'}</b><small>{reason[k]}</small></span></li>)}</ul>
          </section>
        </div>
      </div>
      <h2 data-guide="similar">Similar properties</h2>
      <div className="cards">{similar.map((y) => <Card key={y.id} p={y} />)}</div>
      {asking && <EnquiryDialog property={p} onClose={() => setAsking(false)} />}
    </div>
  );
}
