/**
 * The portal's search engine. Plain functions with no screen code, so the filter bar,
 * the dashboard and (next step) the conversational assistant all use the same logic.
 */
import type { Criteria, Currency, Property } from './types.ts';

export const REGIONS = ['Asia', 'Australia', 'Europe', 'UK', 'USA', 'Africa', 'Middle East', 'Rest of the World'];
export const CLASSES = ['Industrial, Logistics & Data Centres', 'Retail', 'Offices', 'Hotels', 'Mixed Use', 'Other'];

/** Illustrative fixed rates for the demo, not market rates. */
export const USD_PER: Record<string, number> = {
  USD: 1, EUR: 1.1, GBP: 1.3, AED: 0.2723, SAR: 0.2667, QAR: 0.2747, AUD: 0.65, SGD: 0.75, JPY: 0.0067, INR: 0.0115,
  ZAR: 0.055, KES: 0.0077, MAD: 0.1, CAD: 0.72, BRL: 0.18, MXN: 0.053, NZD: 0.6,
};
const SYMBOL: Record<Currency, string> = { USD: '$', EUR: '€', GBP: '£', AED: 'AED ' };

export const priceUsd = (p: Property) => p.askingPrice * USD_PER[p.currency];
export const incomeUsd = (p: Property) => p.netIncome * USD_PER[p.currency];
export function money(usd: number, cur: Currency) {
  const m = usd / USD_PER[cur] / 1e6;
  return `${SYMBOL[cur]}${m >= 100 ? Math.round(m).toLocaleString('en-GB') : m.toFixed(1).replace(/\.0$/, '')}m`;
}

/* ---------- filters ---------- */

export interface Filters {
  q: string;
  regions: string[]; countries: string[]; cities: string[];
  classes: string[]; types: string[];
  tenures: string[]; ids: string[];
  priceMin?: number; priceMax?: number; priceCur: Currency; // millions
  yieldMin?: number; yieldMax?: number; yieldOver?: boolean; // yieldOver: above yieldMin, not equal to it
  incomeMin?: number; // millions, in priceCur
  sizeMin?: number; sizeMax?: number;
}
export const EMPTY: Filters = { q: '', regions: [], countries: [], cities: [], classes: [], types: [], tenures: [], ids: [], priceCur: 'USD' };

type Parents = { country: Record<string, string>; city: Record<string, string>; type: Record<string, string> };
export function parentsOf(list: Property[]): Parents {
  const out: Parents = { country: {}, city: {}, type: {} };
  for (const p of list) {
    out.country[p.country] = p.region;
    out.city[p.city] = p.country;
    out.type[p.propertyType] = p.assetClass;
  }
  return out;
}

/**
 * A narrower choice only narrows its own parent. Choosing Europe + Middle East and then
 * Germany gives German deals plus every Middle East deal, not an empty page.
 */
function locationOk(p: Property, f: Filters, up: Parents) {
  if (!f.regions.length && !f.countries.length && !f.cities.length) return true;
  const cities = f.cities.filter((c) => up.city[c] === p.country);
  if (cities.length) return cities.includes(p.city);
  if (f.countries.includes(p.country)) return true;
  const narrowed = f.countries.some((c) => up.country[c] === p.region) || f.cities.some((c) => up.country[up.city[c]] === p.region);
  return !narrowed && f.regions.includes(p.region);
}
function assetOk(p: Property, f: Filters, up: Parents) {
  if (!f.classes.length && !f.types.length) return true;
  const types = f.types.filter((t) => up.type[t] === p.assetClass);
  return types.length ? types.includes(p.propertyType) : f.classes.includes(p.assetClass);
}

export type Group = 'location' | 'asset' | 'tenure' | 'ids';

/** `skip` leaves one group of filters out, which is how option counts are worked out. */
export function search(list: Property[], f: Filters, skip?: Group): Property[] {
  const up = parentsOf(list);
  const rate = USD_PER[f.priceCur] * 1e6;
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((p) => {
    const text = `${p.name} ${p.city} ${p.country} ${p.region} ${p.assetClass} ${p.propertyType}`.toLowerCase();
    return (
      words.every((w) => text.includes(w)) &&
      (skip === 'location' || locationOk(p, f, up)) &&
      (skip === 'asset' || assetOk(p, f, up)) &&
      (skip === 'tenure' || !f.tenures.length || f.tenures.includes(p.tenure)) &&
      (skip === 'ids' || !f.ids.length || f.ids.includes(p.id)) &&
      (f.priceMin == null || priceUsd(p) >= f.priceMin * rate) &&
      (f.priceMax == null || priceUsd(p) <= f.priceMax * rate) &&
      (f.yieldMin == null || (f.yieldOver ? p.netYieldPct > f.yieldMin : p.netYieldPct >= f.yieldMin)) &&
      (f.yieldMax == null || p.netYieldPct <= f.yieldMax) &&
      (f.incomeMin == null || incomeUsd(p) >= f.incomeMin * rate) &&
      // A deal with no recorded size cannot be shown to meet a size filter
      (f.sizeMin == null || (p.sizeSqm != null && p.sizeSqm >= f.sizeMin)) &&
      (f.sizeMax == null || (p.sizeSqm != null && p.sizeSqm <= f.sizeMax))
    );
  });
}

export function countBy(list: Property[], key: (p: Property) => string) {
  const out: Record<string, number> = {};
  for (const p of list) out[key(p)] = (out[key(p)] ?? 0) + 1;
  return out;
}

export const SORTS = { yield: 'Highest yield', priceLow: 'Lowest price', priceHigh: 'Highest price', income: 'Highest income', size: 'Largest', newest: 'Newest' } as const;
export type Sort = keyof typeof SORTS;
export function sortBy(list: Property[], s: Sort) {
  const by: Record<Sort, (a: Property, b: Property) => number> = {
    yield: (a, b) => b.netYieldPct - a.netYieldPct,
    priceLow: (a, b) => priceUsd(a) - priceUsd(b),
    priceHigh: (a, b) => priceUsd(b) - priceUsd(a),
    income: (a, b) => incomeUsd(b) - incomeUsd(a),
    size: (a, b) => (b.sizeSqm ?? 0) - (a.sizeSqm ?? 0),
    newest: (a, b) => b.addedOn.localeCompare(a.addedOn),
  };
  return [...list].sort(by[s]);
}

/* ---------- filters in the page address, so Back, bookmarks and links from the assistant all work ---------- */

const LISTS = ['regions', 'countries', 'cities', 'classes', 'types', 'tenures', 'ids'] as const;
const NUMBERS = ['priceMin', 'priceMax', 'yieldMin', 'yieldMax', 'incomeMin', 'sizeMin', 'sizeMax'] as const;

export function toQuery(f: Filters): URLSearchParams {
  const q = new URLSearchParams();
  if (f.q) q.set('q', f.q);
  for (const k of LISTS) if (f[k].length) q.set(k, f[k].join('|'));
  for (const k of NUMBERS) if (f[k] != null) q.set(k, String(f[k]));
  if (f.yieldMin != null && f.yieldOver) q.set('yieldOver', '1');
  if (f.priceMin != null || f.priceMax != null || f.incomeMin != null) q.set('priceCur', f.priceCur);
  return q;
}
export function fromQuery(q: URLSearchParams): Filters {
  const f: Filters = { ...EMPTY, q: q.get('q') ?? '' };
  for (const k of LISTS) f[k] = q.get(k)?.split('|').filter(Boolean) ?? [];
  for (const k of NUMBERS) {
    const raw = q.get(k);
    const n = Number(raw);
    if (raw && Number.isFinite(n)) f[k] = n;
  }
  if (f.yieldMin != null && q.get('yieldOver')) f.yieldOver = true;
  const cur = q.get('priceCur');
  if (cur && cur in SYMBOL) f.priceCur = cur as Currency;
  return f;
}
export const link = (f: Partial<Filters>, extra: Record<string, string> = {}) => {
  const q = toQuery({ ...EMPTY, ...f });
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  return `/portal${q.size ? `?${q}` : ''}`;
};

/* ---------- fit with a client's criteria: a plain count of five, never a hidden score ---------- */

export function fit(p: Property, c: Criteria) {
  const usd = priceUsd(p);
  const tests: Record<string, boolean> = {
    // Chosen countries narrow only their own region
    Region: c.regions.includes(p.region) && (!c.countries?.[p.region]?.length || c.countries[p.region].includes(p.country)),
    'Asset class': c.assetClasses.includes(p.assetClass),
    Price: usd >= c.minPriceUsd && usd <= c.maxPriceUsd,
    Yield: p.netYieldPct >= c.minYieldPct,
    Tenure: !c.freeholdOnly || p.tenure === 'Freehold',
  };
  const missed = Object.keys(tests).filter((k) => !tests[k]);
  return {
    tests, missed, met: 5 - missed.length, full: !missed.length,
    near: missed.length === 1 && tests.Region && tests['Asset class'],
  };
}
export const criteriaLink = (c: Criteria) =>
  link({ regions: c.regions, countries: c.regions.flatMap((r) => c.countries?.[r] ?? []), classes: c.assetClasses, priceMin: c.minPriceUsd / 1e6, priceMax: c.maxPriceUsd / 1e6, yieldMin: c.minYieldPct, tenures: c.freeholdOnly ? ['Freehold'] : [] });
