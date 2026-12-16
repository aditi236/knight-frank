'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, Suspense, useState, type ReactNode } from 'react';
import { bg, day, EnquiryDialog, Shell, shortClass, size } from '../../components/ui.tsx';
import { fit, incomeUsd, money, priceUsd } from '../../lib/search.ts';
import { sizeLabel } from '../../lib/describe.ts';
import { BackLink } from '../../components/Back.tsx';
import { today, useStore } from '../../lib/store.tsx';
import type { Property } from '../../lib/types.ts';

export default function ComparePage() {
  return <Shell side="client"><Suspense><Compare /></Suspense></Shell>;
}

/** best: the highest figure is marked. bar: the figure is also drawn as a bar, out of this number, or out of the highest figure when it is 0. */
type Row = { label: string; show: (p: Property) => ReactNode; best?: (p: Property) => number | null; bar?: number };

function Compare() {
  const s = useStore();
  const ids = (useSearchParams().get('ids') ?? '').split(',').filter(Boolean).slice(0, 4);
  const list = ids.map((id) => s.deals.find((p) => p.id === id)).filter((p): p is Property => !!p);
  const [ask, setAsk] = useState<Property | null>(null);
  const c = s.client!;
  if (list.length < 2) return <div className="wrap versus"><BackLink /><div className="empty" style={{ background: '#fff' }}><h2>Choose at least two properties to compare</h2><p className="grey">Tick “Compare” on any property card.</p><Link className="btn" href="/portal">Choose properties</Link></div></div>;

  const years = (p: Property) => p.extra.averageLeaseYears, full = (p: Property) => p.extra.occupancyPct;
  const met = (p: Property) => fit(p, c.criteria).met;
  const parts: [string, Row[]][] = [
    ['Price and income', [
      { label: 'Asking price', show: (p) => money(priceUsd(p), s.currency) },
      { label: 'Net yield', show: (p) => `${p.netYieldPct.toFixed(1)}%`, best: (p) => p.netYieldPct, bar: 0 },
      { label: 'Net income a year', show: (p) => money(incomeUsd(p), s.currency), best: incomeUsd, bar: 0 },
    ]],
    ['Building and leases', [
      { label: 'Asset class', show: (p) => <>{shortClass(p.assetClass)}<small>{p.propertyType}</small></> },
      { label: 'Size', show: (p) => (p.sizeSqm == null ? size(p) : `${size(p)} (${sizeLabel(p)})`) },
      { label: 'Tenure', show: (p) => p.tenure },
      { label: 'Occupancy', show: (p) => (full(p) == null ? 'Not provided' : `${full(p)}%`), best: full, bar: 100 },
      { label: 'Average lease left', show: (p) => (years(p) == null ? 'Not provided' : `${years(p)} years`), best: years, bar: 0 },
    ]],
    ['Fit and points to check', [
      { label: 'Your criteria', show: (p) => { const f = fit(p, c.criteria); return <>Meets {f.met} of 5<span className="five" aria-hidden="true">{Object.values(f.tests).map((ok, i) => <i key={i} className={ok ? '' : 'no'} />)}</span>{f.missed.length > 0 && <small>Misses: {f.missed.join(', ').toLowerCase()}</small>}</>; }, best: met },
      { label: 'Worth checking', show: (p) => p.watchPoint },
      { label: 'Knight Frank role', show: (p) => p.actingFor },
      { label: 'Figures from', show: (p) => `${p.figuresFrom}, ${day(p.figuresDate)}` },
    ]],
  ];
  /** Who comes first on one figure. Says so when they are level or nobody gave the figure. */
  const first = (title: string, score: (p: Property) => number | null, text: (p: Property) => string): [string, string, string] => {
    const known = list.filter((p) => score(p) != null).sort((a, b) => score(b)! - score(a)!);
    if (!known.length) return [title, 'None', 'Not provided'];
    const level = known.filter((p) => score(p) === score(known[0]));
    return [title, text(known[0]), level.length === list.length ? 'The same for all' : level.map((p) => p.name).join(' and ')];
  };
  const short = [
    first('Highest net yield', (p) => p.netYieldPct, (p) => `${p.netYieldPct.toFixed(1)}%`), first('Lowest price', (p) => -priceUsd(p), (p) => money(priceUsd(p), s.currency)),
    first('Longest leases left', years, (p) => `${years(p)} years`), first('Best fit for you', met, (p) => `${met(p)} of 5`),
  ];
  const remove = (id: string) => `/compare?ids=${ids.filter((x) => x !== id).join(',')}`;
  const gaps = list.filter((p) => p.sizeSqm == null || p.extra.averageLeaseYears == null || p.extra.occupancyPct == null);

  return (
    <div className="wrap versus">
      <BackLink fallback="/portal" />
      <div className="ptitle"><div><h1>Compare properties</h1><p>Prepared for {c.organisation}, {day(today())}. All prices are in {s.currency}.</p></div><button className="btn noprint" data-guide="print" onClick={() => print()}>Print or save for my committee</button></div>
      <dl className="kpis" data-guide="short">{short.map(([t, v, who]) => <div key={t}><dt>{t}</dt><dd>{v}</dd><small>{who}</small></div>)}</dl>
      <p className="watch caution">A higher yield can also mean higher risk, so read the points to check.{gaps.length ? ` Some figures were not provided for ${gaps.map((p) => p.name).join(' and ')}.` : ''}</p>
      <div className="slab scroll" data-guide="table"><table style={{ minWidth: 180 + list.length * 200 }}>
        <thead><tr><th><span className="hide">Figure</span></th>{list.map((p) => <th key={p.id}>
          <Link href={`/property/${p.id}`}><i aria-hidden="true" style={bg(p.images[0], 600)} /><h3>{p.name}</h3><small>{p.city}, {p.country}</small></Link>
          {list.length > 2 && <Link className="text noprint" href={remove(p.id)}>Remove<span className="hide"> {p.name}</span></Link>}
        </th>)}</tr></thead>
        <tbody>{parts.map(([title, rows]) => <Fragment key={title}><tr className="part1"><th colSpan={list.length + 1} scope="colgroup">{title}</th></tr>{rows.map((r) => {
          const scores = r.best ? list.map(r.best) : [];
          const high = Math.max(...scores.filter((n): n is number => n != null));
          const mark = new Set(scores).size > 1;
          return <tr key={r.label}><th scope="row">{r.label}</th>{list.map((p, i) => { const n = scores[i], best = mark && n === high; return <td key={p.id} className={best ? 'win' : ''}>{r.show(p)}{best && <span className="tag">Highest</span>}{r.bar != null && n != null && <span className="meter" aria-hidden="true"><b style={{ width: `${(n / (r.bar || high)) * 100}%` }} /></span>}</td>; })}</tr>;
        })}</Fragment>)}
          <tr className="noprint"><th scope="row">Next step</th>{list.map((p) => <td key={p.id}><button className="btn line sm" onClick={() => setAsk(p)}>Enquire<span className="hide"> about {p.name}</span></button></td>)}</tr>
        </tbody>
      </table></div>
      <p className="tiny grey" style={{ marginTop: 16 }}>Sample data. Currency conversions use fixed illustrative rates. Net yield is not total return. This comparison supports a decision and is not investment advice.</p>
      {ask && <EnquiryDialog property={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}
