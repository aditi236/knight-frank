import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLIENTS, PICKS, WHATSAPP } from '../data/clients.ts';
import { ACTIONS, ask, clientIn, fromModel, HELLO, propertyIn, requestFor, type DeskFacts } from './desk.ts';
import { fit } from './search.ts';
import type { Property } from './types.ts';

const properties = JSON.parse(readFileSync('data/properties.json', 'utf8')) as Property[];
const f: DeskFacts = { clients: CLIENTS, properties, whatsapp: WHATSAPP, enquiries: [{ id: 'e1', clientId: 'C1', topic: 'a call', message: 'Can we talk?', at: '2026-12-16' }], access: [], picks: PICKS, currency: 'USD' };
const agents = (q: string, last = {}) => ask(q, f, last).parts.map((p) => p.agent);

test('each request goes to the right agent', () => {
  assert.deepEqual(agents('What needs my attention today?'), ['Adviser Assistant', 'WhatsApp agent', 'Deal Scout']);
  assert.deepEqual(agents('Brief me on Sara'), ['Adviser Assistant', 'WhatsApp agent', 'Deal Scout']);
  assert.deepEqual(agents('What can I offer Daniel?'), ['Deal Scout']);
  assert.deepEqual(agents('What did WhatsApp tell us about Maya?'), ['WhatsApp agent']);
  assert.deepEqual(agents('Draft a note to Sara about Hotel Miradouro'), ['Deal Scout', 'Adviser Assistant']);
  assert.deepEqual(agents('Who would suit Parkside Retail Centre?'), ['Deal Scout']);
  assert.deepEqual(agents('Show me the enquiries'), ['Adviser Assistant']);
  assert.equal(ask('open the inbox', f).tab, 'Inbox');
  for (const q of HELLO) assert.ok(ask(q, f).parts.length, q);
});

test('every property and client can be named, and unknown ones are not guessed', () => {
  for (const p of properties) assert.equal(propertyIn(`who suits ${p.name}?`, properties)?.name, p.name);
  for (const c of CLIENTS) assert.equal(clientIn(`brief me on ${c.contact.split(' ')[0]}`, CLIENTS)?.id, c.id);
  assert.equal(propertyIn('who suits the retail park?', properties), undefined);
  assert.match(ask('tell me a joke', f).text, /did not understand/);
});

test('offers are live full matches that were not sent, and follow-ups remember the client', () => {
  const r = ask('What can I offer Sara?', f), c = CLIENTS[0];
  for (const i of r.parts[0].items) {
    const p = properties.find((x) => x.id === i.offer!.property)!;
    assert.ok(p.status === 'live' && fit(p, c.criteria).full && !PICKS.some((k) => k.clientId === c.id && k.propertyId === p.id));
  }
  assert.equal(ask('what can I offer them?', f, r.about).about.client, 'C1');
});

test('publishing waits for a yes, and says who will be alerted', () => {
  const draft = { ...properties.find((p) => p.status === 'live' && fit(p, CLIENTS[0].criteria).full)!, status: 'draft' };
  const r = ask(`Publish ${draft.name}`, { ...f, properties: [draft, ...properties.filter((p) => p.id !== draft.id)] });
  assert.equal(r.publish, draft.id);
  assert.ok(r.parts[0].items.some((i) => i.title === CLIENTS[0].contact));
});

test('what Claude reads becomes a request the rules send to the right agent', () => {
  const via = (raw: object) => { const i = fromModel(raw, f)!, q = requestFor(i, f)!; return ask(q, f); };
  const hotel = properties.find((p) => p.name === 'Hotel Miradouro')!.id, draft = properties.find((p) => p.status === 'draft')!;
  assert.deepEqual(via({ action: 'brief', client: 'C1' }).parts.map((p) => p.agent), ['Adviser Assistant', 'WhatsApp agent', 'Deal Scout']);
  assert.deepEqual(via({ action: 'offer', client: 'C2' }).parts.map((p) => p.agent), ['Deal Scout']);
  assert.deepEqual(via({ action: 'whatsapp', client: 'C3' }).parts.map((p) => p.agent), ['WhatsApp agent']);
  const note = via({ action: 'draft', client: 'C1', property: hotel });
  assert.deepEqual(note.draft, { client: 'C1', property: hotel });
  assert.deepEqual(via({ action: 'fit', client: 'C1', property: hotel }).draft, undefined);
  assert.equal(via({ action: 'publish', property: draft.id }).publish, draft.id);
  assert.equal(via({ action: 'open', tab: 'WhatsApp' }).tab, 'WhatsApp');
  assert.equal(via({ action: 'brief', client: 'none' }).waiting, 'Brief me on {}');
  for (const action of ACTIONS) { const i = fromModel({ action, client: 'C1', property: hotel, tab: 'Inbox', how: 'inbox' }, f)!; const q = requestFor(i, f); if (q) assert.doesNotMatch(ask(q, f).text, /did not understand/, action); }
});

test('only known jobs, clients, properties and tabs are kept from Claude', () => {
  assert.equal(fromModel({ action: 'delete everything' }, f), undefined);
  assert.equal(fromModel(null, f), undefined);
  assert.deepEqual(fromModel({ action: 'brief', client: 'C99', property: 'KF-NOPE', tab: 'Settings' }, f), { action: 'brief' });
  assert.equal(requestFor({ action: 'unknown' }, f), undefined);
  // Publishing still waits for the adviser: Claude can only ask the question
  const p = properties.find((x) => x.status === 'draft')!;
  assert.match(ask(requestFor({ action: 'publish', property: p.id }, f)!, f).text, /^Publish .*\?/);
});
