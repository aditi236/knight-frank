/**
 * Matches, near misses and first drafts for the adviser, written only from recorded facts.
 */
import { becauseOf, type Signals } from './describe.ts';
import { fit, money, priceUsd, sortBy } from './search.ts';
import type { Client, Currency, Property } from './types.ts';

export interface Facts { properties: Property[] }

export const matchesFor = (c: Client, f: Facts) => sortBy(f.properties.filter((p) => p.status === 'live' && fit(p, c.criteria).full), 'yield');

/** Clients who miss by one of price, yield or tenure. The region and kind of property always fit. */
export const nearFor = (p: Property, clients: Client[]) => clients.filter((c) => fit(p, c.criteria).near);
export const nearMisses = (c: Client, f: Facts) => sortBy(f.properties.filter((p) => p.status === 'live' && fit(p, c.criteria).near), 'yield');

/** The one thing a near miss gets wrong, in words. */
export function missText(p: Property, c: Client, cur: Currency): string {
  const k = c.criteria, usd = priceUsd(p), miss = fit(p, k).missed[0];
  return miss === 'Price' ? (usd > k.maxPriceUsd ? `price is ${money(usd - k.maxPriceUsd, cur)} above the top of the range` : `price is ${money(k.minPriceUsd - usd, cur)} below the bottom of the range`)
    : miss === 'Yield' ? `net yield is ${p.netYieldPct.toFixed(1)}%, and the target is ${k.minYieldPct.toFixed(1)}%` : miss === 'Tenure' ? 'it is leasehold, and the target is freehold' : '';
}

/**
 * A first draft of why a property suits a client, for the adviser to edit. It never sends itself.
 * Pass the property and signals as the client sees them, so nothing confidential slips in.
 */
export function draftNote(p: Property, c: Client, s: Signals, cur: Currency): string {
  const x = fit(p, c.criteria), why = becauseOf(p, { ...s, searched: () => undefined }).text;
  const meets = x.full ? 'This meets all five of your criteria.' : x.near ? `This meets four of your five criteria. The exception: ${missText(p, c, cur).replace('the range', 'your range').replace('the target', 'your target')}.` : `This meets ${x.met} of your five criteria. It misses ${x.missed.join(', ').toLowerCase().replace(/, ([^,]*)$/, ' and $1')}.`;
  const hidden = p.name.startsWith('Confidential');
  return [meets, why && `It is ${why[0].toLowerCase()}${why.slice(1)}.`, hidden ? 'It is a private sale, so I can share more once you request access.' : `One point to check: ${p.watchPoint[0].toLowerCase()}${p.watchPoint.slice(1)}.`].filter(Boolean).join(' ');
}

/** A first draft for the adviser to edit. It never sends itself. */
export function draftReply(c: Client, p: Property | undefined, approved: boolean): string {
  const hi = `Dear ${c.contact.split(' ')[0]},\n\nThank you for your message.`;
  if (!p) return `${hi} I would be glad to help. Are you free for a short call this week?\n\nKind regards,\nLayla`;
  if (p.confidential && !approved) return `${hi} This is a private sale, so please accept the NDA on the property page. I will then share the full details.\n\nKind regards,\nLayla`;
  const x = fit(p, c.criteria);
  return `${hi} ${p.name} has a net yield of ${p.netYieldPct.toFixed(1)}% and is ${p.tenure.toLowerCase()}. It meets ${x.met} of your 5 criteria${x.missed.length ? `, missing ${x.missed.join(', ').toLowerCase()}` : ''}. One point to check is: ${p.watchPoint.toLowerCase()}. I will ask the seller for more on this.\n\nAre you free for a short call this week?\n\nKind regards,\nLayla`;
}
