/** Property descriptions written from the record, so there is always something useful to read and nothing invented. */
import { fromQuery, incomeUsd, money, priceUsd, search, USD_PER } from './search.ts';
import type { Client, Currency, Doc, Holding, Property, Search } from './types.ts';

/** Offices are usually measured by net lettable area, and other property by gross. A real dataset should state which. */
export const sizeLabel = (p: Property) => (p.assetClass === 'Offices' ? 'NLA' : 'GLA');

const average = (p: Property, deals: Property[]) => { const l = deals.filter((x) => x.assetClass === p.assetClass); return { n: l.length, pct: Math.round((l.reduce((s, x) => s + x.netYieldPct, 0) / l.length) * 10) / 10 }; };
const className = (p: Property) => (p.assetClass.startsWith('Industrial') ? 'industrial, logistics and data properties' : p.assetClass === 'Other' ? 'specialist properties' : p.assetClass === 'Hotels' ? 'hotels' : p.assetClass === 'Offices' ? 'offices' : `${p.assetClass.toLowerCase()} properties`);

export function summaryOf(p: Property, deals: Property[], cur: Currency): string {
  const kind = p.propertyType.toLowerCase();
  const what = /(warehouse|park|centre|mall|office|hotel)$/.test(kind) ? `${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind}` : `a ${p.assetClass === 'Mixed Use' ? 'mixed use' : 'specialist'} property (${kind})`;
  const a = average(p, deals);
  const side = p.netYieldPct > a.pct ? 'above' : p.netYieldPct < a.pct ? 'below' : 'in line with';
  return `${p.name} is ${what} in ${p.city}, ${p.country}. It is for sale at ${money(priceUsd(p), cur)} and earns ${money(incomeUsd(p), cur)} net income a year.${a.n > 2 ? ` Its ${p.netYieldPct.toFixed(1)}% net yield is ${side} the ${a.pct.toFixed(1)}% average for the ${a.n} ${className(p)} in this portal.` : ''}`;
}

export function highlightsOf(p: Property, deals: Property[], cur: Currency): string[] {
  const a = average(p, deals), x = p.extra;
  const best = [
    p.highlight,
    ...(p.previousPrice ? [`Price reduced from ${money(p.previousPrice * USD_PER[p.currency], cur)} to ${money(priceUsd(p), cur)}`] : []),
    ...(a.n > 2 && p.netYieldPct > a.pct ? [`Net yield ${(p.netYieldPct - a.pct).toFixed(1)} points above the portal average for this asset class`] : []),
    ...(x.occupancyPct != null && x.occupancyPct >= 95 ? [`${x.occupancyPct}% occupied`] : []),
    ...(x.averageLeaseYears != null && x.averageLeaseYears >= 5 ? [`${x.averageLeaseYears} years left on leases, on average`] : []),
    ...(x.largestTenantPct != null && x.largestTenantPct <= 25 ? [`Income spread across tenants: the largest provides ${x.largestTenantPct}%`] : []),
    ...(p.tenure === 'Freehold' ? ['Freehold, so there is no land lease to renew'] : []),
  ];
  // Plain facts fill the list when the record has little that stands out
  const facts = [`${money(incomeUsd(p), cur)} net income a year`, ...(p.sizeSqm != null ? [`${p.sizeSqm.toLocaleString('en-GB')} sq m ${sizeLabel(p)}`] : []), `${p.netYieldPct.toFixed(1)}% net yield`];
  return [...best, ...facts.slice(0, Math.max(0, 3 - best.length))].slice(0, 5);
}

/** Why a property might interest this client, from what they own, saved, opened and searched for. */
export interface Signals { saved: Property[]; opened: Property[]; owned: Holding[]; searched: (p: Property) => string | undefined }
export function becauseOf(p: Property, s: Signals): { score: number; text?: string } {
  const like = (x: { assetClass: string; region: string }) => x.assetClass === p.assetClass && x.region === p.region;
  const saved = s.saved.find((x) => x.id !== p.id && like(x)), opened = s.opened.find((x) => x.id !== p.id && like(x));
  const near = s.owned.find((x) => x.city === p.city), owned = near ?? s.owned.find(like), search = s.searched(p);
  const why = [search && `Matches your search: “${search}”`, saved && `Similar to ${saved.name}, which you saved`, opened && `Similar to ${opened.name}, whose memorandum you opened`, owned && (near ? `In the same city as ${owned.name}, which you own` : `Similar to ${owned.name}, which you own`)].filter((x): x is string => !!x);
  return { score: why.length, text: why[0] };
}
/** Pass the deals as this client sees them, so a reason never names a property that is hidden from them. */
export function signalsOf(client: Client, deals: Property[], f: { shortlist: Record<string, string[]>; docs: Doc[]; searches: Record<string, Search[]> }): Signals {
  const pick = (ids: string[]) => deals.filter((p) => ids.includes(p.id));
  // A search that finds most of the portal says little about the client
  const found = (f.searches[client.id] ?? []).map((x) => ({ text: x.text, ids: new Set(search(deals, fromQuery(new URLSearchParams(x.query))).map((p) => p.id)) })).filter((x) => x.ids.size <= 15);
  return {
    saved: pick(f.shortlist[client.id] ?? []), opened: pick(f.docs.filter((d) => d.clientId === client.id && d.kind === 'Memorandum' && d.status === 'Opened').map((d) => d.propertyId ?? '')), owned: client.portfolio,
    searched: (p) => found.find((x) => x.ids.has(p.id))?.text,
  };
}
export const teamOf = (c: Client) => c.team.map((t) => `${t.name}, ${t.role.toLowerCase()}`);
