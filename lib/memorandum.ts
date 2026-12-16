/** The sample investment memorandum, laid out from the property record. Every figure comes from that record. */
import { highlightsOf, sizeLabel, summaryOf } from './describe.ts';
import { LOGO } from './logo.ts';
import { A4, Pdf, widthOf, wrap, type Jpeg } from './pdf.ts';
import { incomeUsd, money, priceUsd } from './search.ts';
import type { Currency, Property } from './types.ts';

const INK = '#202320', GREY = '#5e615e', RED = '#d0103a', LINE = '#d3d3d3', CLAY = '#efefeb', APRICOT = '#fdeedb', AMBER = '#6e4310';
const X = 48, W = A4.w - X * 2, GAP = 7, HALF = (W - GAP) / 2, EXTRA_H = 170;

/** The space each photo fills, so it can be cropped to that shape first. */
export function photoSpaces(count: number): { w: number; h: number }[] {
  return Array.from({ length: count }, (_, i) => (i === 0 ? { w: W, h: count === 1 ? 420 : 275 } : i < 3 ? { w: count === 2 ? W : HALF, h: count === 2 ? 190 : 150 } : { w: HALF, h: EXTRA_H }));
}

export const fileName = (p: Property) => `${p.name.replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim()} - Investment memorandum.pdf`;
const date = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function memorandum(p: Property, deals: Property[], cur: Currency, photos: Jpeg[], who: { organisation: string; adviser: string; on: string }): Uint8Array<ArrayBuffer> {
  const d = new Pdf();
  let y = 0;
  const para = (text: string, size: number, lead: number, hex = INK, x = X, w = W) => { for (const l of wrap(text, w, size)) { d.text(l, x, y, size, hex); y += lead; } };
  const heading = (text: string) => { y += 22; d.text(text, X, y, 19, INK, 'serif'); y += 20; };
  const header = () => { d.page(); d.box(0, 0, A4.w, 70, INK); d.outline(LOGO, X, 17, 0.9, '#ffffff'); const t = 'Investment memorandum'; d.text(t, A4.w - X - widthOf(t, 11), 39, 11, '#ffffff'); y = 92; };

  // Page 1: the property, its photos and the three main figures
  header();
  d.box(X, y, W, 26, APRICOT); d.text('Sample document. This is a fictional property and not a real offer. Photos are illustrative.', X + 12, y + 17, 9.5, AMBER);
  y += 60;
  for (const l of wrap(p.name, W, 30, 'serif')) { d.text(l, X, y, 30, INK, 'serif'); y += 32; }
  d.text(`${p.city}, ${p.country}`, X, y - 10, 12, GREY);
  y += 8;
  const spaces = photoSpaces(photos.length);
  if (photos[0]) { d.photo(photos[0], X, y, spaces[0].w, spaces[0].h); y += spaces[0].h + GAP; }
  if (photos[1]) { photos.slice(1, 3).forEach((f, i) => d.photo(f, X + i * (HALF + GAP), y, spaces[i + 1].w, spaces[i + 1].h)); y += spaces[1].h + GAP; }
  y += 18;
  ([['Asking price', money(priceUsd(p), cur), INK], ['Net yield', `${p.netYieldPct.toFixed(1)}%`, RED], ['Net income a year', money(incomeUsd(p), cur), INK]] as const).forEach(([k, v, hex], i) => {
    const x = X + (W / 3) * i;
    if (i) d.box(x - 14, y - 8, 0.8, 42, LINE);
    d.text(k, x, y, 10, GREY); d.text(v, x, y + 29, 27, hex, 'serif');
  });

  // Page 2: the words and the facts
  header();
  heading('Summary'); para(summaryOf(p, deals, cur), 11, 16);
  heading('Key highlights');
  for (const h of highlightsOf(p, deals, cur)) { d.box(X, y - 7, 5, 5, RED); para(h, 11, 16, INK, X + 16, W - 16); y += 3; }
  y += 8;
  const check = wrap(`Worth checking: ${p.watchPoint}.`, W - 24, 11);
  d.box(X, y - 4, W, check.length * 16 + 14, APRICOT); y += 13;
  for (const l of check) { d.text(l, X + 12, y, 11, AMBER); y += 16; }
  y += 6;
  heading('Key facts');
  const x = p.extra, no = 'Not provided';
  const facts: [string, string][] = [
    ['Asking price', `${money(priceUsd(p), cur)}${p.currency === cur ? '' : ` (${p.currency} ${(p.askingPrice / 1e6).toLocaleString('en-GB')}m)`}`], ['Net income a year', money(incomeUsd(p), cur)], ['Net yield', `${p.netYieldPct.toFixed(1)}%`], ['Tenure', p.tenure],
    ['Asset class', p.assetClass], ['Property type', p.propertyType], [`Size (${sizeLabel(p)})`, p.sizeSqm == null ? no : `${p.sizeSqm.toLocaleString('en-GB')} sq m`], ['Occupancy', x.occupancyPct == null ? no : `${x.occupancyPct}%`],
    ['Average lease left', x.averageLeaseYears == null ? no : `${x.averageLeaseYears} years`], ['Largest tenant', x.largestTenantPct == null ? no : `${x.largestTenantPct}% of income`], ['Knight Frank role', p.actingFor],
  ];
  y -= 6;
  facts.forEach(([k, v], i) => { if (i % 2 === 0) d.box(X, y, W, 22, CLAY); d.text(k, X + 10, y + 15, 10.5, GREY); d.text(v, X + 190, y + 15, 10.5, INK, 'bold'); y += 22; });
  y += 22;
  para(`Prepared for ${who.organisation} on ${date(who.on)}. Your adviser is ${who.adviser}.`, 9.5, 14);
  para(`Source of figures: ${p.figuresFrom}, ${date(p.figuresDate)}. Buyers should make their own checks. Currency conversions use fixed illustrative rates, set on 15 December 2026. Net yield is yearly net income divided by price. It is not the same as total return.`, 9.5, 14, GREY);

  // Any more photos get pages of their own
  photos.slice(3).forEach((f, i) => {
    if (i % 6 === 0) { header(); heading('More photos'); }
    d.photo(f, X + (i % 2) * (HALF + GAP), y, HALF, EXTRA_H);
    if (i % 2) y += EXTRA_H + GAP;
  });
  d.each((i, of) => { d.box(X, A4.h - 44, W, 0.8, LINE); d.text(`${p.name}, sample document`, X, A4.h - 28, 8.5, GREY); const t = `Page ${i} of ${of}`; d.text(t, A4.w - X - widthOf(t, 8.5), A4.h - 28, 8.5, GREY); });
  return d.bytes(`Investment memorandum: ${p.name}`);
}
