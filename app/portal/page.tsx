'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useBecause } from '../../components/useBecause.ts';
import { chipsOf, FilterBar, toggleClass, toggleRegion } from '../../components/FilterBar.tsx';
import { RegionTiles } from '../../components/RegionTiles.tsx';
import { BackLink } from '../../components/Back.tsx';
import { kindOf } from '../../components/DashboardParts.tsx';
import { Icon, type IconName } from '../../components/Icon.tsx';
import { bg, Card, FitTag, Heart, Shell, shortClass, size } from '../../components/ui.tsx';
import { CLASSES, countBy, EMPTY, fit, fromQuery, incomeUsd, money, priceUsd, search, sortBy, SORTS, toQuery, type Filters, type Sort } from '../../lib/search.ts';
import { sizeLabel } from '../../lib/describe.ts';
import { useStore } from '../../lib/store.tsx';
import type { Property } from '../../lib/types.ts';

const WorldMap = dynamic(() => import('../../components/WorldMap.tsx'), { ssr: false, loading: () => <p className="grey">Loading the map…</p> });

const SETS = { all: 'All properties', recommended: 'Recommended for you', picks: 'Broker matches', shortlist: 'My shortlist', viewed: 'Recently viewed' };
type SetName = keyof typeof SETS;
const NOTE: Record<SetName, string> = {
  all: 'Everything for sale with Knight Frank today', recommended: 'They meet at least 4 of your 5 criteria', picks: 'Chosen for you by Layla, with her notes',
  shortlist: 'The ones you saved with the heart', viewed: 'The last one you opened comes first',
};
const KIND: Record<string, IconName> = { Retail: 'shop', Offices: 'building', Hotels: 'bed', 'Mixed Use': 'layers', Other: 'dots' };
const VIEWS: [string, IconName][] = [['cards', 'grid'], ['list', 'list'], ['map', 'globe']];
const EMPTY_TEXT: Record<SetName, string> = {
  all: 'Nothing matches all of those choices', recommended: 'No recommendations match those choices', picks: 'Your adviser has not picked any properties like this yet',
  shortlist: 'Nothing on your shortlist yet. Press the heart on any property to add it', viewed: 'You have not viewed any properties like this yet',
};

export default function PortalPage() {
  return <Shell side="client"><Suspense><Portal /></Suspense></Shell>;
}

function Portal() {
  const s = useStore();
  const router = useRouter();
  // The router reports address changes slightly late, so keep our own copy: typing stays instant and no choice is lost
  const routed = useSearchParams();
  const [query, setQuery] = useState(routed.toString());
  useEffect(() => setQuery(window.location.search.slice(1)), [routed]);
  const params = new URLSearchParams(query);
  const [compare, setCompare] = useState<string[]>([]);
  const me = s.client!;

  const f = fromQuery(params);
  const setName = (params.get('set') ?? 'all') in SETS ? ((params.get('set') ?? 'all') as SetName) : 'all';
  const view = params.get('view') ?? 'cards';
  const sort = ((params.get('sort') ?? 'yield') in SORTS ? params.get('sort') ?? 'yield' : 'yield') as Sort;

  function go(next: { f?: Filters; set?: string; view?: string; sort?: string }) {
    const q = toQuery(next.f ?? f);
    const rest = { set: next.set ?? setName, view: next.view ?? view, sort: next.sort ?? sort };
    if (rest.set !== 'all') q.set('set', rest.set);
    if (rest.view !== 'cards') q.set('view', rest.view);
    if (rest.sort !== 'yield') q.set('sort', rest.sort);
    const url = `/portal${q.size ? `?${q}` : ''}`;
    setQuery(q.toString());
    // Typing replaces the address; choosing something adds a step, so Back works as expected
    if (next.f && next.f.q !== f.q) window.history.replaceState(null, '', url); else window.history.pushState(null, '', url);
  }

  // A search the client stays on for a few seconds counts as a recent search
  const key = toQuery(f).toString(), { saveSearch } = s;
  const label = chipsOf({ ...f, ids: [] }, s.deals).map(([t]) => t).join(', ');
  useEffect(() => { if (!label) return; const t = setTimeout(() => saveSearch(label, key), 4000); return () => clearTimeout(t); }, [key, label, saveSearch]);

  const because = useBecause();
  const viewed = s.viewed[me.id] ?? [];
  const poolOf = (k: SetName): Property[] => (k === 'recommended' ? s.deals.filter((p) => { const x = fit(p, me.criteria); return x.full || x.near; })
    : k === 'picks' ? s.deals.filter((p) => s.picks.some((x) => x.clientId === me.id && x.propertyId === p.id))
      : k === 'shortlist' ? s.deals.filter((p) => (s.shortlist[me.id] ?? []).includes(p.id))
        : k === 'viewed' ? s.deals.filter((p) => viewed.includes(p.id)) : s.deals);
  const pool = poolOf(setName);
  let found = sortBy(search(pool, f), sort);
  if (setName === 'recommended' && sort === 'yield') found = [...found].sort((a, b) => fit(b, me.criteria).met - fit(a, me.criteria).met || because(b).score - because(a).score);
  if (setName === 'viewed' && !params.get('sort')) found = [...found].sort((a, b) => viewed.indexOf(a.id) - viewed.indexOf(b.id));

  const regionCounts = countBy(search(pool, f, 'location'), (p) => p.region);
  const classCounts = countBy(search(pool, f, 'asset'), (p) => p.assetClass);
  const pick = (id: string) => setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < 4 ? [...c, id] : c));
  const why = setName === 'picks' ? 'pick' as const : setName === 'recommended' ? 'fit' as const : undefined;

  return (
    <>
      <section className="wrap where">
        <BackLink />
        <h1>Where would you like to invest?</h1>
        <div data-guide="regions"><RegionTiles counts={regionCounts} value={f.regions} onToggle={(r) => go({ f: toggleRegion(f, r, s.deals) })} onOnly={(r) => go({ f: { ...f, regions: [r], countries: [], cities: [] } })} /></div>
        <div className="kinds" data-guide="classes">
          <div className="kind"><button aria-pressed={!f.classes.length && !f.types.length} onClick={() => go({ f: { ...f, classes: [], types: [] } })}><Icon name="grid" /><span>All classes<small>{Object.values(classCounts).reduce((a, b) => a + b, 0)}</small></span></button></div>
          {CLASSES.map((c) => { const on = f.classes.includes(c); return (
            <div key={c} className="kind"><button aria-pressed={on} title={shortClass(c)} onClick={() => go({ f: toggleClass(f, c, s.deals) })}><Icon name={on ? 'check' : KIND[c] ?? 'factory'} /><span>{kindOf(c)}<small>{classCounts[c] ?? 0}</small></span></button>
              {f.classes.length > 0 && !on && <button className="only" aria-label={`Show only ${shortClass(c)}`} onClick={() => go({ f: { ...f, classes: [c], types: [] } })}>Only</button>}</div>
          ); })}</div>
      </section>
      <FilterBar list={pool} f={f} set={(x) => go({ f: x })} cur={s.currency} />

      <section className="wrap" style={{ paddingTop: 14, paddingBottom: compare.length ? 120 : 64 }}>
        <div className="setbar">
          <div className="sets" data-guide="sets" role="group" aria-label="Which properties to show">{(Object.keys(SETS) as SetName[]).filter((k) => k !== 'viewed' || k === setName).map((k) => <button key={k} aria-pressed={k === setName} onClick={() => go({ set: k })}>{SETS[k]}<small>{search(poolOf(k), f).length}</small></button>)}</div>
          <div className="row" data-guide="view"><select className="sortsel" aria-label="Sort by" value={sort} onChange={(e) => go({ sort: e.target.value })}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <div className="seg" role="group" aria-label="View">{VIEWS.map(([v, icon]) => <button key={v} aria-pressed={v === view} onClick={() => go({ view: v })}><Icon name={icon} size={18} />{v[0].toUpperCase() + v.slice(1)}</button>)}</div></div>
        </div>
        <div className="tally"><h2 id="results" aria-live="polite">{found.length} {found.length === 1 ? 'property' : 'properties'}</h2><p className="grey">{found.length < pool.length ? `Out of ${pool.length} in this list, using your filters` : NOTE[setName]}</p></div>
        {!found.length ? (
          <div className="empty" data-guide="results"><h3>{EMPTY_TEXT[setName]}</h3><div className="row">{toQuery(f).size > 0 && <button className="btn" onClick={() => go({ f: EMPTY })}>Clear all filters</button>}{setName !== 'all' && <button className="btn line" onClick={() => go({ set: 'all' })}>Show all properties</button>}</div></div>
        ) : view === 'map' ? <WorldMap list={found} /> : view === 'list' ? (
          <div className="slab scroll" data-guide="results"><table className="stock">
            <thead><tr><th>Property</th><th>Fit</th><th className="num">Price</th><th className="num">Net yield</th><th className="num">Income a year</th><th>Tenure</th><th className="num">Size</th><th>Compare</th><th><span className="hide">Shortlist</span></th></tr></thead>
            <tbody>{found.map((p) => <tr key={p.id}>
              <td><Link className="who3" href={`/property/${p.id}`}><i style={bg(p.images[0], 240)} aria-hidden="true" /><span><b>{p.name}</b><small>{p.city}, {p.country}</small><small>{shortClass(p.assetClass)}, {p.propertyType.toLowerCase()}</small></span></Link></td>
              <td><FitTag p={p} /></td>
              <td className="num">{money(priceUsd(p), s.currency)}</td><td className="num hot">{p.netYieldPct.toFixed(1)}%</td><td className="num">{money(incomeUsd(p), s.currency)}</td><td>{p.tenure}</td><td className="num">{size(p)}{p.sizeSqm != null && <small>{sizeLabel(p)}</small>}</td>
              <td><label className="tickbox"><input type="checkbox" aria-label={`Compare ${p.name}`} checked={compare.includes(p.id)} onChange={() => pick(p.id)} /></label></td><td><Heart p={p} /></td>
            </tr>)}</tbody>
          </table></div>
        ) : <div className="cards" data-guide="results">{found.map((p) => <Card key={p.id} p={p} why={why} because={why === 'fit' ? because(p).text : undefined} picked={compare.includes(p.id)} onPick={() => pick(p.id)} />)}</div>}
      </section>

      {compare.length > 0 && <div className="tray"><div className="wrap">
        <span aria-live="polite">{compare.length === 1 ? 'Choose one more property to compare' : compare.length === 4 ? '4 properties chosen, which is the most you can compare' : `${compare.length} properties chosen`}</span>
        <button className="btn ghost" onClick={() => setCompare([])}>Clear</button>
        <button className="btn" disabled={compare.length < 2} onClick={() => router.push(`/compare?ids=${compare.join(',')}`)}>Compare</button>
      </div></div>}
    </>
  );
}
