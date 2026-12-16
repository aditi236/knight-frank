/** Reads a spreadsheet saved as CSV and checks every row before anything is added. */
import { CLASSES, REGIONS, USD_PER } from './search.ts';
import type { Property } from './types.ts';

export const COLUMNS = ['Name', 'City', 'Country', 'Region', 'Asset class', 'Property type', 'Currency', 'Asking price', 'Net income', 'Net yield %', 'Size sq m', 'Tenure', 'Highlight', 'Point to check', 'Latitude', 'Longitude'];
export const EXAMPLE = [COLUMNS, ['Harbour Gate Hotel', 'Muscat', 'Oman', 'Middle East', 'Hotels', 'City hotel', 'USD', '64000000', '4544000', '7.1', '14800', 'Freehold', '142 rooms near the old harbour', 'Pool area needs repair', '23.59', '58.41']]
  .map((r) => r.map((c) => (/[",]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(',')).join('\r\n');

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '', quoted = false;
  const body = text.replace(/^﻿/, '');
  const endCell = () => { rows.at(-1)!.push(cell.trim()); cell = ''; };
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) { if (ch === '"' && body[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ',') endCell();
    else if (ch === '\n') { endCell(); rows.push([]); }
    else if (ch !== '\r') cell += ch;
  }
  endCell();
  return rows.filter((r) => r.some(Boolean));
}

export const DEFAULT_PHOTO: Record<string, string> = {
  [CLASSES[0]]: '1553413077-190dd305871c', Retail: '1481437156560-3205f6a55735', Offices: '1554469384-e58fac16e23a',
  Hotels: '1566073771259-6a8506099945', 'Mixed Use': '1487958449943-2429e8be8625', Other: '1562774053-701939374585',
};

/** The problems that stop a deal being saved. A yield that does not match is reported, never changed silently. */
export function problems(p: Property): string[] {
  const out: string[] = [];
  if (!p.name) out.push('Name is missing');
  if (!p.city || !p.country) out.push('City or country is missing');
  if (!REGIONS.includes(p.region)) out.push(`Region “${p.region}” is not one of the eight`);
  if (!CLASSES.includes(p.assetClass)) out.push(`Asset class “${p.assetClass}” is not recognised`);
  if (!USD_PER[p.currency]) out.push(`Currency “${p.currency}” is not supported`);
  if (!['Freehold', 'Leasehold'].includes(p.tenure)) out.push('Tenure must be Freehold or Leasehold');
  if (!(p.askingPrice > 0) || !(p.netIncome > 0)) out.push('Asking price and net income must be above zero');
  else {
    const real = (p.netIncome / p.askingPrice) * 100;
    if (!(Math.abs(real - p.netYieldPct) < 0.06)) out.push(`Yield says ${p.netYieldPct}%, but income divided by price gives ${real.toFixed(1)}%`);
  }
  if (p.sizeSqm != null && !(p.sizeSqm > 0)) out.push('Size must be a number above zero');
  return out;
}

export function fromCsv(text: string, today: string): { property: Property; problems: string[] }[] | string {
  const [head, ...rows] = parseCsv(text);
  const missing = COLUMNS.slice(0, 12).filter((c) => !head?.some((h) => h.toLowerCase() === c.toLowerCase()));
  if (!head || missing.length) return `These columns are missing: ${missing.join(', ')}. Use the template to start.`;
  if (!rows.length) return 'The file has headings but no properties.';
  const num = (v: string) => Number(v.replace(/[,\s%]/g, ''));
  return rows.map((r, i) => {
    const at = (c: string) => r[head.findIndex((h) => h.toLowerCase() === c.toLowerCase())] ?? '';
    const pos = [at('Latitude'), at('Longitude')].map((v) => (v === '' ? NaN : Number(v)));
    const p: Property = {
      ...blank(today), id: `KF-U${Date.now().toString(36)}${i}`, name: at('Name'), city: at('City'), country: at('Country'), region: at('Region'), assetClass: at('Asset class'),
      propertyType: at('Property type') || at('Asset class'), currency: at('Currency').toUpperCase(), askingPrice: num(at('Asking price')), netIncome: num(at('Net income')), netYieldPct: num(at('Net yield %')),
      sizeSqm: at('Size sq m') ? num(at('Size sq m')) : null, tenure: at('Tenure'), highlight: at('Highlight') || 'Description to follow', watchPoint: at('Point to check') || 'Details to be confirmed', lat: pos[0], lng: pos[1],
    };
    p.summary = p.highlight;
    p.images = [DEFAULT_PHOTO[p.assetClass] ?? DEFAULT_PHOTO.Offices];
    return { property: p, problems: problems(p) };
  });
}

export const blank = (today: string): Property => ({
  id: '', name: '', city: '', country: '', region: 'Middle East', assetClass: 'Hotels', propertyType: 'City hotel', currency: 'USD', askingPrice: 0, netIncome: 0, netYieldPct: 0, sizeSqm: null, tenure: 'Freehold',
  summary: '', highlight: '', watchPoint: '', extra: { occupancyPct: null, averageLeaseYears: null, largestTenantPct: null }, confidential: false, status: 'draft', lat: NaN, lng: NaN, images: [],
  actingFor: 'Knight Frank acts for the seller', figuresFrom: "Seller's information, sample data", figuresDate: today, addedOn: today,
});
