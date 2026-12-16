'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CLASSES, countBy, EMPTY, parentsOf, REGIONS, search, type Filters } from '../lib/search.ts';
import type { Currency, Property } from '../lib/types.ts';
import { Icon } from './Icon.tsx';
import { shortClass } from './ui.tsx';

type ListKey = 'regions' | 'countries' | 'cities' | 'classes' | 'types' | 'tenures' | 'ids';
type Set = (f: Filters) => void;
export const toggle = (f: Filters, k: ListKey, v: string): Filters => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });

/** Taking a region or asset class off also takes off the narrower choices inside it. */
export function toggleRegion(f: Filters, r: string, list: Property[]): Filters {
  const next = toggle(f, 'regions', r);
  if (next.regions.includes(r)) return next;
  const up = parentsOf(list);
  return { ...next, countries: next.countries.filter((c) => up.country[c] !== r), cities: next.cities.filter((c) => up.country[up.city[c]] !== r) };
}
export function toggleClass(f: Filters, c: string, list: Property[]): Filters {
  const next = toggle(f, 'classes', c);
  if (next.classes.includes(c)) return next;
  const up = parentsOf(list);
  return { ...next, types: next.types.filter((t) => up.type[t] !== c) };
}

function Drop({ label, on, right, children }: { label: string; on: boolean; right?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="dd" ref={ref}>
      <button ref={btn} type="button" className={on ? 'on' : ''} aria-expanded={open} onClick={() => setOpen(!open)}>{label}<Icon name="next" size={14} /></button>
      {open && <div className={`pop ${right ? 'right' : ''}`}>{children}<button type="button" className="btn sm" style={{ width: '100%', marginTop: 14 }} onClick={() => setOpen(false)}>Show results</button></div>}
    </div>
  );
}

interface Option { value: string; label?: string; group: string; count: number }
/** A tick list with headings, live counts and its own search box when it is long. */
function Options({ name, options, value, onToggle }: { name: string; options: Option[]; value: string[]; onToggle: (v: string) => void }) {
  const [q, setQ] = useState('');
  const shown = options.filter((o) => `${o.label ?? o.value} ${o.group}`.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(shown.map((o) => o.group))];
  return (
    <>
      {options.length > 9 && <input className="in" aria-label={`Find ${name}`} placeholder={`Find ${name}`} value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 8 }} />}
      <div className="opts">
        {groups.map((g) => <div key={g}><h4>{g}</h4>{shown.filter((o) => o.group === g).map((o) => (
          <label key={o.value} className={o.count || value.includes(o.value) ? '' : 'none'}><input type="checkbox" checked={value.includes(o.value)} onChange={() => onToggle(o.value)} /><span>{o.label ?? o.value}</span><small>{o.count}</small></label>
        ))}</div>)}
        {!shown.length && <p className="grey" style={{ padding: 16 }}>Nothing found for “{q}”.</p>}
      </div>
    </>
  );
}

function Range({ label, unit, min, max, step, onChange }: { label: string; unit: string; min?: number; max?: number; step?: number; onChange: (min?: number, max?: number) => void }) {
  const num = (v: string) => (v === '' ? undefined : Math.max(0, Number(v)));
  return (
    <div className="grid2" style={{ gap: 10 }}>
      <label className="f">From, {unit}<input type="number" min={0} step={step} aria-label={`Lowest ${label}`} placeholder="Any" value={min ?? ''} onChange={(e) => onChange(num(e.target.value), max)} /></label>
      <label className="f">To, {unit}<input type="number" min={0} step={step} aria-label={`Highest ${label}`} placeholder="Any" value={max ?? ''} onChange={(e) => onChange(min, num(e.target.value))} /></label>
    </div>
  );
}

const SIGN: Record<Currency, string> = { USD: '$', EUR: '€', GBP: '£', AED: 'AED ' };
const range = (a: number | undefined, b: number | undefined, pre: string, post: string) =>
  a != null && b != null ? `${pre}${a.toLocaleString('en-GB')}${post} to ${pre}${b.toLocaleString('en-GB')}${post}` : a != null ? `${pre}${a.toLocaleString('en-GB')}${post} or more` : `Up to ${pre}${b!.toLocaleString('en-GB')}${post}`;

/** Every active filter as a label and the search without it. Used by the filter bar and the assistant. */
export function chipsOf(f: Filters, list: Property[]): [string, Filters][] {
  const off = (k: ListKey) => f[k].map((v): [string, Filters] => [k === 'classes' ? shortClass(v) : k === 'ids' ? list.find((p) => p.id === v)?.name ?? v : v, k === 'regions' ? toggleRegion(f, v, list) : k === 'classes' ? toggleClass(f, v, list) : toggle(f, k, v)]);
  const chip = (on: boolean, label: () => string, patch: Partial<Filters>): [string, Filters][] => (on ? [[label(), { ...f, ...patch }]] : []);
  return [
    ...chip(!!f.q, () => `“${f.q}”`, { q: '' }),
    ...(['regions', 'countries', 'cities', 'classes', 'types', 'tenures', 'ids'] as const).flatMap(off),
    ...chip(f.priceMin != null || f.priceMax != null, () => range(f.priceMin, f.priceMax, SIGN[f.priceCur], 'm'), { priceMin: undefined, priceMax: undefined }),
    ...chip(f.yieldMin != null || f.yieldMax != null, () => (f.yieldOver && f.yieldMax == null ? `Yield above ${f.yieldMin}%` : `Yield ${range(f.yieldMin, f.yieldMax, '', '%').toLowerCase()}`), { yieldMin: undefined, yieldMax: undefined, yieldOver: undefined }),
    ...chip(f.incomeMin != null, () => `Income ${range(f.incomeMin, undefined, SIGN[f.priceCur], 'm')}`, { incomeMin: undefined }),
    ...chip(f.sizeMin != null || f.sizeMax != null, () => `Size ${range(f.sizeMin, f.sizeMax, '', ' sq m').toLowerCase()}`, { sizeMin: undefined, sizeMax: undefined }),
  ];
}

export function FilterBar({ list, f, set, cur }: { list: Property[]; f: Filters; set: Set; cur: Currency }) {
  const up = parentsOf(list);
  const inPlace = countBy(search(list, f, 'location'), (p) => p.country);
  const cityCount = countBy(search(list, f, 'location'), (p) => p.city);
  const typeCount = countBy(search(list, f, 'asset'), (p) => p.propertyType);
  const tenureCount = countBy(search(list, f, 'tenure'), (p) => p.tenure);
  const forIds = search(list, f, 'ids');
  const byGroup = (order: string[]) => (a: Option, b: Option) => order.indexOf(a.group) - order.indexOf(b.group) || (a.label ?? a.value).localeCompare(b.label ?? b.value);
  const inRegion = (r: string) => !f.regions.length || f.regions.includes(r);

  const countries = Object.entries(up.country).filter(([, r]) => inRegion(r)).map(([value, group]) => ({ value, group, count: inPlace[value] ?? 0 })).sort(byGroup(REGIONS));
  const cities = Object.entries(up.city).filter(([c, k]) => inRegion(up.country[k]) && (!f.countries.length || f.countries.includes(k) || f.cities.includes(c))).map(([value, k]) => ({ value, group: k, count: cityCount[value] ?? 0 })).sort((a, b) => a.group.localeCompare(b.group) || a.value.localeCompare(b.value));
  const types = Object.entries(up.type).filter(([, c]) => !f.classes.length || f.classes.includes(c)).map(([value, group]) => ({ value, group, count: typeCount[value] ?? 0 })).sort(byGroup(CLASSES));
  const props = list.filter((p) => forIds.includes(p) || f.ids.includes(p.id)).map((p) => ({ value: p.id, label: `${p.name}, ${p.city}`, group: p.region, count: 1 })).sort(byGroup(REGIONS));

  const price = (priceMin?: number, priceMax?: number) => set({ ...f, priceMin, priceMax, priceCur: f.incomeMin != null ? f.priceCur : cur });
  const quick = (label: string, on: boolean, act: () => void) => <button key={label} type="button" aria-pressed={on} onClick={act}>{label}</button>;
  const s = SIGN[f.priceMin != null || f.priceMax != null ? f.priceCur : cur];
  const chips = chipsOf(f, list);
  const n = (k: number, word: string) => (k ? `${word} (${k})` : word);

  return (
    <div className="filters" data-guide="filters"><div className="wrap">
      <div className="fbar">
        <label className="find"><Icon name="search" size={19} /><input className="in" type="search" aria-label="Search by property, city or country" placeholder="Search property, city or country" value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} /></label>
        <Drop label={n(f.countries.length + f.cities.length, 'Country and city')} on={!!(f.countries.length + f.cities.length)}>
          {/* Singapore is both a country and a city, so each option says which it is */}
          <Options name="a country or city" value={[...f.countries.map((v) => `country:${v}`), ...f.cities.map((v) => `city:${v}`)]}
            options={[...countries.map((c) => ({ ...c, label: c.value, value: `country:${c.value}` })), ...cities.map((c) => ({ ...c, label: c.value, value: `city:${c.value}`, group: `Cities in ${c.group}` }))]}
            onToggle={(v) => { const [kind, name] = v.split(':'); set(toggle(f, kind === 'country' ? 'countries' : 'cities', name)); }} />
        </Drop>
        <Drop label={n(f.types.length, 'Property type')} on={!!f.types.length}><Options name="a property type" value={f.types} options={types} onToggle={(v) => set(toggle(f, 'types', v))} /></Drop>
        <Drop label="Price" on={f.priceMin != null || f.priceMax != null}>
          <div className="quick">{([[undefined, 50], [50, 100], [100, 250], [250, undefined]] as const).map(([a, b]) => quick(range(a, b, s, 'm'), f.priceMin === a && f.priceMax === b, () => price(a, b)))}</div>
          <Range label="price in millions" unit={`${s.trim()} million`} min={f.priceMin} max={f.priceMax} onChange={price} />
        </Drop>
        <Drop label="Net yield" on={f.yieldMin != null || f.yieldMax != null}>
          <div className="quick">{[5, 6, 7, 8].map((y) => quick(`${y}% or more`, f.yieldMin === y && f.yieldMax == null, () => set({ ...f, yieldMin: y, yieldMax: undefined, yieldOver: undefined })))}</div>
          <Range label="net yield" unit="%" step={0.1} min={f.yieldMin} max={f.yieldMax} onChange={(yieldMin, yieldMax) => set({ ...f, yieldMin, yieldMax, yieldOver: undefined })} />
        </Drop>
        <Drop label={n(f.tenures.length, 'Tenure')} on={!!f.tenures.length}><Options name="tenure" value={f.tenures} options={['Freehold', 'Leasehold'].map((value) => ({ value, group: 'Land tenure', count: tenureCount[value] ?? 0 }))} onToggle={(v) => set(toggle(f, 'tenures', v))} /></Drop>
        <Drop label={n(f.ids.length + Number(f.incomeMin != null) + Number(f.sizeMin != null || f.sizeMax != null), 'More')} on={!!f.ids.length || f.incomeMin != null || f.sizeMin != null || f.sizeMax != null} right>
          <label className="f" style={{ marginBottom: 14 }}>Lowest net income a year, {SIGN[f.incomeMin != null || f.priceMin != null || f.priceMax != null ? f.priceCur : cur].trim()} million
            <input type="number" min={0} step={0.5} placeholder="Any" value={f.incomeMin ?? ''} onChange={(e) => set({ ...f, incomeMin: e.target.value === '' ? undefined : Math.max(0, +e.target.value), priceCur: f.priceMin != null || f.priceMax != null ? f.priceCur : cur })} /></label>
          <Range label="size in square metres" unit="sq m" step={1000} min={f.sizeMin} max={f.sizeMax} onChange={(sizeMin, sizeMax) => set({ ...f, sizeMin, sizeMax })} />
          <details className="named" open={f.ids.length > 0}><summary>Choose properties by name</summary><Options name="a property" value={f.ids} options={props} onToggle={(v) => set(toggle(f, 'ids', v))} /></details>
        </Drop>
      </div>
      {chips.length > 0 && <div className="chips">{chips.map(([t, next], i) => <button key={t + i} type="button" className="chip" onClick={() => set(next)} aria-label={`Remove ${t}`}>{t}<span aria-hidden="true">×</span></button>)}<button type="button" className="text" onClick={() => set(EMPTY)}>Clear all</button></div>}
    </div></div>
  );
}
