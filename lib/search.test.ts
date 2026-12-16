import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLIENTS } from '../data/clients.ts';
import { CLASSES, EMPTY, fit, fromQuery, money, search, sortBy, toQuery, type Filters } from './search.ts';
import { blank, EXAMPLE, fromCsv } from './csv.ts';
import type { Property } from './types.ts';

const all: Property[] = JSON.parse(readFileSync(new URL('../data/properties.json', import.meta.url), 'utf8'));
const live = all.filter((p) => p.status === 'live');
const find = (f: Partial<Filters>) => search(live, { ...EMPTY, ...f });
const names = (l: Property[]) => l.map((p) => p.name).sort();
const IND = CLASSES[0];

test('brief question 1: Europe logistics above 6.5%', () => {
  assert.deepEqual(names(find({ regions: ['Europe'], classes: [IND], yieldMin: 6.51 })), ['Ebro Trade Park', 'Lyon East Warehouse', 'Maasvlakte Freight Hub', 'Silesia Distribution Park']);
});
test('brief question 2: Middle East hotels below AED 500m', () => {
  assert.deepEqual(names(find({ regions: ['Middle East'], classes: ['Hotels'], priceMax: 500, priceCur: 'AED' })), ['Al Seef Creek Hotel', 'Pearl Lagoon Hotel']);
});
test('brief question 3: three highest-yielding UK offices', () => {
  const top = sortBy(find({ regions: ['UK'], classes: ['Offices'] }), 'yield').slice(0, 3).map((p) => p.name);
  assert.deepEqual(top, ['Temple Quay House', "St Peter's Court", 'Waverley Point']);
});
test('brief question 4: Europe logistics, EUR 50m to 150m, above 6%, no leasehold', () => {
  assert.equal(find({ regions: ['Europe'], classes: [IND], priceMin: 50, priceMax: 150, priceCur: 'EUR', yieldMin: 6.01, tenures: ['Freehold'] }).length, 3);
});

test('several regions and asset classes combine', () => {
  const l = find({ regions: ['Europe', 'Middle East'], classes: ['Hotels', 'Offices'] });
  assert.ok(l.length > 3);
  assert.ok(l.every((p) => ['Europe', 'Middle East'].includes(p.region) && ['Hotels', 'Offices'].includes(p.assetClass)));
  assert.equal(new Set(l.map((p) => p.region + p.assetClass)).size, 4);
});
test('a country narrows only its own region', () => {
  const l = find({ regions: ['Europe', 'Middle East'], countries: ['Germany'] });
  assert.ok(l.filter((p) => p.region === 'Europe').every((p) => p.country === 'Germany'));
  assert.equal(l.filter((p) => p.region === 'Middle East').length, live.filter((p) => p.region === 'Middle East').length);
});
test('a city narrows its region, and works alone', () => {
  assert.ok(find({ cities: ['Dubai'] }).every((p) => p.city === 'Dubai'));
  const l = find({ regions: ['Middle East', 'UK'], cities: ['Dubai'] });
  assert.ok(l.filter((p) => p.region === 'Middle East').every((p) => p.city === 'Dubai'));
  assert.ok(l.some((p) => p.region === 'UK'));
});
test('a property type narrows only its own asset class', () => {
  const l = find({ classes: [IND, 'Hotels'], types: ['Data centre'] });
  assert.ok(l.filter((p) => p.assetClass === IND).every((p) => p.propertyType === 'Data centre'));
  assert.equal(l.filter((p) => p.assetClass === 'Hotels').length, live.filter((p) => p.assetClass === 'Hotels').length);
});
test('missing sizes never pass a size filter, and text search uses every word', () => {
  assert.ok(find({ sizeMin: 1 }).every((p) => p.sizeSqm != null));
  assert.deepEqual(names(find({ q: 'dubai hotel' })), ['Al Seef Creek Hotel']);
});
test('filters survive a round trip through the page address', () => {
  const f: Filters = { ...EMPTY, regions: ['Europe', 'UK'], classes: [IND], types: ['Data centre'], priceMin: 50, priceCur: 'EUR', yieldMin: 6.5, q: 'hub' };
  assert.deepEqual(fromQuery(new URLSearchParams(toQuery(f).toString())), f);
  assert.equal(fromQuery(new URLSearchParams('priceMin=abc')).priceMin, undefined);
});

test('client stories', () => {
  const [sara, daniel, maya] = CLIENTS;
  const by = (n: string) => all.find((p) => p.name === n)!;
  assert.ok(fit(by('Marina Crescent Hotel'), sara.criteria).full);
  assert.ok(fit(by('Aldgate Exchange'), daniel.criteria).full);
  assert.ok(fit(by('Parkside Retail Centre'), maya.criteria).full);
  assert.deepEqual([maya, daniel, sara].map((c) => fit(by('Maasvlakte Freight Hub'), c.criteria).met), [5, 4, 3]);
});
test('money', () => {
  assert.equal(money(117.089e6, 'USD'), '$117m');
  assert.equal(money(430e6 * 0.2723, 'AED'), 'AED 430m');
});
test('spreadsheet upload checks every row', () => {
  const ok = fromCsv(EXAMPLE, '2026-12-16');
  assert.ok(Array.isArray(ok) && ok.length === 1 && !ok[0].problems.length && ok[0].property.status === 'draft');
  const bad = fromCsv(EXAMPLE.replace('7.1', '9.9').replace('Middle East', 'Mars'), '2026-12-16');
  assert.ok(Array.isArray(bad) && bad[0].problems.length === 2);
  assert.equal(typeof fromCsv('Name,City\nA,B', '2026-12-16'), 'string');
  assert.equal(blank('2026-12-16').status, 'draft');
});
