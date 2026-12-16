/** Changes to a client's criteria asked for in the chat. Nothing is saved here: the client confirms first. */
import { money, parentsOf } from './search.ts';
import type { Criteria, Currency, Property } from './types.ts';

export interface Places { regions: string[]; countries: string[]; cities: string[]; classes: string[]; types: string[] }
export interface Delta { add: Places; remove: Places; replace: boolean; minPriceUsd?: number; maxPriceUsd?: number; minYieldPct?: number; freeholdOnly?: boolean }

export function applyDelta(c: Criteria, d: Delta, deals: Property[]): Criteria {
  const up = parentsOf(deals);
  const next: Criteria = { ...c, countries: { ...c.countries } };
  const chosen = next.countries!;
  // Criteria work by country, so a city stands for its country
  const nations = (p: Places) => [...new Set([...p.countries, ...p.cities.map((x) => up.city[x])])];
  if (d.replace && d.add.regions.length + nations(d.add).length) { next.regions = []; for (const r of Object.keys(chosen)) delete chosen[r]; }
  for (const r of d.add.regions) { if (!next.regions.includes(r)) next.regions = [...next.regions, r]; delete chosen[r]; }
  for (const k of nations(d.add)) {
    const r = up.country[k];
    if (!next.regions.includes(r)) { next.regions = [...next.regions, r]; chosen[r] = [k]; }
    else if (chosen[r]?.length && !chosen[r].includes(k)) chosen[r] = [...chosen[r], k];
  }
  for (const r of d.remove.regions) { next.regions = next.regions.filter((x) => x !== r); delete chosen[r]; }
  for (const k of nations(d.remove)) {
    const r = up.country[k];
    if (!next.regions.includes(r)) continue;
    const left = (chosen[r]?.length ? chosen[r] : Object.keys(up.country).filter((x) => up.country[x] === r)).filter((x) => x !== k);
    if (left.length) chosen[r] = left; else { next.regions = next.regions.filter((x) => x !== r); delete chosen[r]; }
  }
  const kinds = [...new Set([...d.add.classes, ...d.add.types.map((x) => up.type[x])])];
  if (kinds.length) next.assetClasses = d.replace ? kinds : [...new Set([...next.assetClasses, ...kinds])];
  next.assetClasses = next.assetClasses.filter((x) => !d.remove.classes.includes(x));
  if (d.minPriceUsd != null) next.minPriceUsd = d.minPriceUsd;
  if (d.maxPriceUsd != null) next.maxPriceUsd = d.maxPriceUsd;
  if (d.minYieldPct != null) next.minYieldPct = d.minYieldPct;
  if (d.freeholdOnly != null) next.freeholdOnly = d.freeholdOnly;
  return next;
}

/** Criteria as labelled text, so a change can be shown as before and after. */
export const criteriaRows = (c: Criteria, cur: Currency): [string, string][] => [
  ['Regions', c.regions.join(', ') || 'None'],
  ['Countries', c.regions.flatMap((r) => c.countries?.[r] ?? []).join(', ') || 'Any in these regions'],
  ['Property', c.assetClasses.map((a) => (a.startsWith('Industrial') ? 'Industrial, logistics and data' : a)).join('; ') || 'None'],
  ['Deal size', `${money(c.minPriceUsd, cur)} to ${money(c.maxPriceUsd, cur)}`],
  ['Net yield', `${c.minYieldPct.toFixed(1)}% or more`],
  ['Tenure', c.freeholdOnly ? 'Freehold only' : 'Freehold or leasehold'],
];

export function changesBetween(a: Criteria, b: Criteria, cur: Currency): [string, string, string][] {
  const after = criteriaRows(b, cur);
  return criteriaRows(a, cur).map(([k, v], i): [string, string, string] => [k, v, after[i][1]]).filter(([, x, y]) => x !== y);
}

/** Why these criteria cannot be saved, if they cannot. */
export const criteriaProblem = (c: Criteria) => (!c.regions.length ? 'That would leave no regions. Keep at least one.' : !c.assetClasses.length ? 'That would leave no asset classes. Keep at least one.' : c.maxPriceUsd <= c.minPriceUsd ? 'That would put the highest price at or below the lowest. Please give me both, for example “change my budget to $50m to $150m”.' : undefined);
