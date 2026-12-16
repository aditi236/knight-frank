import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLIENTS } from '../data/clients.ts';
import { answer, EXAMPLES, fromModel, understand, type Context, type ModelIntent } from './assistant.ts';
import { draftNote, missText } from './brief.ts';
import { highlightsOf, signalsOf } from './describe.ts';
import { EMPTY, fit, search, type Filters } from './search.ts';
import type { Property } from './types.ts';

const all: Property[] = JSON.parse(readFileSync(new URL('../data/properties.json', import.meta.url), 'utf8'));
// The client sees a confidential deal without its name
const deals = all.filter((p) => p.status === 'live').map((p) => (p.confidential ? { ...p, name: `Confidential ${p.propertyType.toLowerCase()}`, watchPoint: 'Shared once access is approved' } : p));
const ctx = (more: Partial<Context> = {}): Context => ({ deals, client: CLIENTS[0], currency: 'USD', previous: { ...EMPTY }, lastIds: [], shortlist: ['KF-S021', 'KF-S052'], picks: ['KF-S050'], viewed: [], updates: [], ...more });
const ask = (q: string, more: Partial<Context> = {}) => { const c = ctx(more), i = understand(q, c); return { i, r: answer(i, c), found: search(deals, i.filters).map((p) => p.name).sort() }; };
const from = (q: string, then: string) => ask(then, { previous: understand(q, ctx()).filters });
const name = (id: string) => deals.find((p) => p.id === id)!.name;

test('brief question 1', () => {
  assert.deepEqual(ask(EXAMPLES[0]).found, ['Ebro Trade Park', 'Lyon East Warehouse', 'Maasvlakte Freight Hub', 'Silesia Distribution Park']);
});
test('brief question 2', () => {
  const { i, found } = ask(EXAMPLES[1]);
  assert.equal(i.filters.priceCur, 'AED');
  assert.deepEqual(found, ['Al Seef Creek Hotel', 'Pearl Lagoon Hotel']);
});
test('brief question 3', () => {
  const { i, r } = ask(EXAMPLES[2]);
  assert.equal(i.kind, 'compare');
  assert.deepEqual(r.ids.map(name), ['Temple Quay House', "St Peter's Court", 'Waverley Point']);
  assert.equal(r.href, '/compare?ids=KF-S028,KF-S027,KF-S029');
});
test('brief question 4', () => {
  const { i, found } = ask(EXAMPLES[3]);
  assert.deepEqual([i.filters.priceMin, i.filters.priceMax, i.filters.priceCur, i.filters.yieldMin, i.filters.yieldOver, i.filters.incomeMin, i.filters.tenures], [50, 150, 'EUR', 6, true, undefined, ['Freehold']]);
  assert.deepEqual(found, ['Ebro Trade Park', 'Rheinpark Logistics Centre', 'Silesia Distribution Park']);
});

test('many ways to say the same thing', () => {
  const cases: [string, Partial<Filters>][] = [
    ['hotels in dubai under 100m', { classes: ['Hotels'], cities: ['Dubai'], priceMax: 100, priceCur: 'USD' }],
    ['warehouses in Germany or Poland, 6% or more', { types: ['Warehouse'], countries: ['Germany', 'Poland'], yieldMin: 6 }],
    ['Offices between 50 and 150 million pounds', { classes: ['Offices'], priceMin: 50, priceMax: 150, priceCur: 'GBP' }],
    ['retail €40-90m', { classes: ['Retail'], priceMin: 40, priceMax: 90, priceCur: 'EUR' }],
    ['UAE hotels no more than 1.2bn AED', { classes: ['Hotels'], countries: ['United Arab Emirates'], priceMax: 1200, priceCur: 'AED' }],
    ['freehold offices in South Africa', { classes: ['Offices'], countries: ['South Africa'], tenures: ['Freehold'] }],
    ['offices in the US at least 20,000 sqm', { classes: ['Offices'], regions: ['USA'], sizeMin: 20000 }],
    ['show us hotels', { classes: ['Hotels'] }],
    ['Europe except Germany', { regions: ['Europe'], countries: ['Netherlands', 'Poland', 'Spain', 'France', 'Portugal', 'Austria'] }],
    ['logistics with income above €5m', { classes: ['Industrial, Logistics & Data Centres'], incomeMin: 5, priceCur: 'EUR' }],
    ['properties yielding 5 to 6%', { yieldMin: 5, yieldMax: 6 }],
    ['data centres worldwide', { types: ['Data centre'] }],
    ['everything in São Paulo', { cities: ['Sao Paulo'] }],
    ['mixed use in Saudi, SAR 600m max', { classes: ['Mixed Use'], countries: ['Saudi Arabia'], priceMax: 160, priceCur: 'USD' }],
  ];
  for (const [q, want] of cases) {
    const f = understand(q, ctx()).filters;
    for (const k of Object.keys({ ...EMPTY, ...want }) as (keyof Filters)[]) assert.deepEqual(Array.isArray(f[k]) ? [...(f[k] as string[])].sort() : f[k], Array.isArray((want as Filters)[k]) ? [...((want as Filters)[k] as string[])].sort() : (want[k] ?? (k === 'priceCur' ? f[k] : EMPTY[k])), `${q}: ${k}`);
  }
});

test('follow-up questions change the search on screen', () => {
  const a = from('logistics in the Middle East above 6%', 'What about Europe?').i.filters;
  assert.deepEqual([a.regions, a.classes[0], a.yieldMin], [['Europe'], 'Industrial, Logistics & Data Centres', 6]);
  assert.deepEqual(from('hotels in Europe', 'also the UK').i.filters.regions, ['Europe', 'UK']);
  assert.deepEqual(from('hotels in Europe', 'only freehold').i.filters.classes, ['Hotels']);
  assert.equal(from('hotels in Europe above 6%', 'Remove the yield limit').i.filters.yieldMin, undefined);
  assert.deepEqual(from('hotels in Europe above 6%', 'offices in Asia').i.filters, { ...EMPTY, regions: ['Asia'], classes: ['Offices'] });
  assert.deepEqual(from('offices in the UK', 'compare the top three').r.ids.map(name), ['Temple Quay House', "St Peter's Court", 'Waverley Point']);
  assert.match(from('offices in the UK', 'Which has the longest lease?').r.text, /^Waverley Point .* 6\.1 years/);
});

test('questions about one property use its record', () => {
  assert.match(ask('What is the yield on Aldgate Exchange?').r.text, /5\.6%/);
  assert.match(ask('any risks with miradouro?').r.text, /bathrooms due for renovation/);
  assert.match(ask('how long are the leases?', { propertyId: 'KF-S026' }).r.text, /5\.1 years/);
  assert.match(ask('what is the occupancy?', { propertyId: 'KF-S021' }).r.text, /not recorded/);
  assert.deepEqual(ask('compare Aldgate Exchange and Kanalhaus').r.ids, ['KF-S026', 'KF-S020']);
  assert.deepEqual(ask('compare my shortlist').r.ids, ['KF-S021', 'KF-S052']);
});
test('figures worked out from the list', () => {
  const uk = deals.filter((p) => p.region === 'UK' && p.assetClass === 'Offices');
  assert.match(ask('How many offices are in the UK?').r.text, new RegExp(`${uk.length} properties`));
  assert.match(ask('average yield of UK offices').r.text, new RegExp(`${(uk.reduce((n, p) => n + p.netYieldPct, 0) / uk.length).toFixed(1)}%`));
});
test('it is honest about limits', () => {
  assert.equal(ask('should I buy Kanalhaus?').i.kind, 'advice');
  const paris = ask('hotels in Paris');
  assert.match(paris.r.text, /could not find “Paris”/);
  assert.equal(paris.r.href, undefined);
  assert.equal(ask('tell me a joke').i.kind, 'unknown');
  const none = ask('hotels in the UK above 9%');
  assert.match(none.r.text, /Nothing matches/);
  assert.ok(none.r.next.includes('Remove the yield limit'));
});
test('limits it cannot apply are said out loud, never guessed', () => {
  const rooms = ask('hotels with more than 200 rooms');
  assert.equal(rooms.i.filters.priceMin, undefined);
  assert.match(rooms.r.text, /cannot filter by number of rooms/);
  assert.match(ask('occupancy above 95% offices in UK').r.text, /cannot filter by occupancy/);
  assert.match(ask('long leases in the UK').r.text, /cannot filter by lease length/);
  assert.match(ask('hotels in paris or lisbon').r.text, /could not find “paris”/);
  assert.equal(ask('industrial assets above 8').i.filters.yieldMin, 8);
});
test('the client\'s own lists ignore the last search', () => {
  assert.deepEqual(from('hotels in Abu Dhabi', 'What do you recommend for me?').i.filters, EMPTY);
  assert.deepEqual(from('hotels in Abu Dhabi', 'show my shortlist').i.filters, EMPTY);
  assert.deepEqual(ask('recommended hotels').i.filters.classes, ['Hotels']);
});
test('the last answer can be picked up', () => {
  const last = ask('offices in the UK').r.ids;
  assert.deepEqual(ask('tell me about the first one', { lastIds: last }).r.ids, [last[0]]);
  assert.match(ask('What should I check?', { lastIds: ['KF-S049'] }).r.text, /land is leasehold/);
  assert.equal(from('offices in the UK', 'sort by price').i.sort, 'priceLow');
  assert.equal(ask('whats new').i.kind, 'updates');
});
test('pages open by name', () => {
  const pages: [string, string][] = [['go to my dashboard', '/dashboard'], ['open my portfolio', '/portfolio'], ['show my documents', '/dashboard?open=documents'], ['take me to my enquiries', '/dashboard?open=activity'], ['has Layla replied?', '/dashboard?open=activity'], ['show me my criteria', '/dashboard?open=criteria'], ['take me back to the investment portal', '/portal']];
  for (const [q, href] of pages) assert.equal(ask(q, { previous: understand('hotels in Europe', ctx()).filters }).r.href, href, q);
  assert.equal(ask('open the memorandum', { propertyId: 'KF-S020' }).r.download, 'KF-S020');
  for (const q of ['open the memorandum for Kanalhaus', 'Download the memorandum for Kanalhaus']) { const { r } = ask(q); assert.equal(r.download, 'KF-S020', q); assert.equal(r.href, undefined, q); }
  assert.equal(ask('send my enquiry').i.kind, 'enquire');
  assert.equal(ask('which properties fit my criteria?').i.set, 'recommended');
  assert.equal(ask('care homes').i.kind, 'search');
});
test('the shortlist changes only for the right properties', () => {
  assert.deepEqual(ask('save Kanalhaus').r.act, { type: 'save', ids: ['KF-S020'] });
  assert.deepEqual(ask('add it to my shortlist', { propertyId: 'KF-S020' }).r.act, { type: 'save', ids: ['KF-S020'] });
  assert.deepEqual(ask('save the first one', { lastIds: ['KF-S028', 'KF-S027'] }).r.act, { type: 'save', ids: ['KF-S028'] });
  assert.deepEqual(ask('save these', { lastIds: ['KF-S028', 'KF-S021'] }).r.act, { type: 'save', ids: ['KF-S028'] });
  assert.deepEqual(ask('remove Olaya Quarter from my shortlist').r.act, { type: 'unsave', ids: ['KF-S052'] });
  assert.equal(ask('save Olaya Quarter').r.act, undefined);
  assert.equal(ask('save it', { lastIds: ['KF-S028', 'KF-S027'] }).r.act, undefined);
  assert.equal(ask('show my shortlist').i.kind, 'search');
  assert.equal(ask('compare my shortlist').i.kind, 'compare');
});
test('currency', () => {
  assert.deepEqual(ask('show prices in AED').r.act, { type: 'currency', to: 'AED' });
  assert.deepEqual(ask('switch to euros').r.act, { type: 'currency', to: 'EUR' });
  assert.deepEqual(ask('can I see it in £').r.act, { type: 'currency', to: 'GBP' });
  assert.equal(ask('prices in rupees please').r.act, undefined);
  assert.equal(ask('hotels below 100 million euros').i.kind, 'search');
});
test('access is offered, never requested without the client', () => {
  const { r } = ask('request access', { propertyId: 'KF-S048' });
  assert.deepEqual(r.confirm, { type: 'access', id: 'KF-S048' });
  assert.deepEqual(ask('I need access to the confidential hotel in Abu Dhabi').r.confirm, { type: 'access', id: 'KF-S048' });
  assert.deepEqual(ask('open the memorandum', { propertyId: 'KF-S048' }).r.confirm, { type: 'access', id: 'KF-S048' });
  assert.equal(ask('request access', { propertyId: 'KF-S048', access: { 'KF-S048': 'requested' } }).r.confirm, undefined);
  assert.equal(ask('request access', { propertyId: 'KF-S020' }).r.confirm, undefined);
  assert.equal(ask('what is an NDA?').i.kind, 'explain');
});
test('criteria changes are shown before and after, and wait', () => {
  const old = CLIENTS[0].criteria; // Middle East and Europe; hotels and mixed use; $40m to $140m; 6.5%; freehold
  const next = (q: string) => { const r = ask(q, { previous: understand('offices in Asia above 9%', ctx()).filters }).r; assert.equal(r.act, undefined); return r.confirm?.type === 'criteria' ? r.confirm.next : undefined; };
  assert.deepEqual(next('add Asia to my criteria')?.regions, [...old.regions, 'Asia']);
  assert.deepEqual(next('change my regions to the UK')?.regions, ['UK']);
  assert.deepEqual(next('add Japan to my criteria')?.countries?.Asia, ['Japan']);
  assert.deepEqual(next('remove hotels from my criteria')?.assetClasses, old.assetClasses.filter((x) => x !== 'Hotels'));
  assert.equal(next('lower my minimum yield to 6%')?.minYieldPct, 6);
  assert.equal(next('raise my budget to $200m')?.maxPriceUsd, 200e6);
  assert.equal(next('raise my budget to 200')?.maxPriceUsd, 200e6);
  assert.equal(next('set my minimum price to $50m')?.minPriceUsd, 50e6);
  const range = next('change my budget to $50m to $180m'); assert.deepEqual([range?.minPriceUsd, range?.maxPriceUsd], [50e6, 180e6]);
  assert.equal(next('include leasehold in my criteria')?.freeholdOnly, false);
  assert.equal(next('raise my budget to $200m')?.minYieldPct, old.minYieldPct);
  assert.equal(ask('edit my criteria').r.editCriteria, true);
  assert.match(ask('remove Europe and the Middle East from my criteria').r.text, /no regions/);
  assert.match(ask('change my budget to $20m').r.text, /at or below the lowest/);
});
test('a confidential property is never named', () => {
  for (const q of ['Corniche Grand Hotel price', 'tell me about Corniche', 'confidential hotels in Abu Dhabi', 'hotels in the Middle East', 'risks of this property']) {
    const { r } = ask(q, { propertyId: 'KF-S048' });
    assert.doesNotMatch(JSON.stringify(r), /Corniche|large deal size/i, q);
  }
});
test('an enquiry is prepared, not sent', () => {
  const { r } = ask('Send an enquiry about Olaya Quarter');
  assert.deepEqual(r.enquire, { propertyId: 'KF-S052' });
  assert.match(r.text, /Nothing goes to Layla until you do/);
});
test('values from an AI model are checked against the portal', () => {
  const m: ModelIntent = { kind: 'search', change: 'new', regions: ['europe', 'Atlantis'], countries: [], cities: [], classes: ['Hotels'], types: [], tenures: ['Rented'], propertyIds: ['KF-FAKE'], priceMin: null, priceMax: -5, currency: 'XYZ', yieldMin: 6, yieldMax: null, yieldAbove: true, incomeMin: null, sizeMin: null, sizeMax: null, clear: [], sort: 'nonsense', limit: null, topic: 'none', metric: null, set: null, term: null, unknownPlace: null, map: false, ignored: [], page: null };
  const i = fromModel(m, ctx())!;
  assert.deepEqual([i.filters.regions, i.filters.tenures, i.filters.priceMax, i.filters.yieldMin, i.ids, i.sort], [['Europe'], [], undefined, 6, [], undefined]);
  assert.equal(fromModel({ ...m, kind: 'hack' as never }, ctx()), null);
});
test('every property has three to five highlights', () => {
  for (const p of all) { const n = highlightsOf(p, deals, 'USD'); assert.ok(n.length >= 3 && n.length <= 5 && new Set(n).size === n.length, p.name); }
});
test('a drafted match note states the facts and hides private sales', () => {
  for (const c of CLIENTS) {
    const signals = signalsOf(c, deals, { shortlist: { [c.id]: ['KF-S048', 'KF-S018', 'KF-S038'] }, docs: [], searches: {} });
    for (const p of deals) {
      const note = draftNote(p, c, signals, 'USD');
      for (const x of all.filter((y) => y.confidential)) assert.ok(!note.includes(x.name) && (p.id !== x.id || !note.includes(x.watchPoint)), `${c.contact}: ${note}`);
      assert.equal(/all five/.test(note), fit(p, c.criteria).full);
      assert.doesNotMatch(note, /undefined|null|NaN|: \./);
    }
    for (const p of deals.filter((x) => fit(x, c.criteria).near)) assert.ok(missText(p, c, 'USD'), `${c.contact} ${p.name}`);
  }
});
