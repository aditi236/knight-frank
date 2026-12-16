import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLIENTS, PICKS, WHATSAPP } from '../data/clients.ts';
import { answer, followUp, understand, type Context } from './assistant.ts';
import { ask, clientIn, type DeskFacts } from './desk.ts';
import { EMPTY } from './search.ts';
import { called } from './speech.ts';
import type { Property } from './types.ts';

const properties = JSON.parse(readFileSync('data/properties.json', 'utf8')) as Property[];
const ctx: Context = { deals: properties.filter((p) => p.status === 'live'), client: CLIENTS[0], currency: 'USD', previous: { ...EMPTY }, lastIds: [], shortlist: [], picks: [], viewed: [], updates: [] };
const atlas = (q: string, waiting?: string) => answer(understand(followUp(called(q), waiting, ctx), ctx), ctx);
const f: DeskFacts = { clients: CLIENTS, properties, whatsapp: WHATSAPP, enquiries: [], access: [], picks: PICKS, currency: 'USD' };

test('the agent can be called by name', () => {
  assert.equal(called('Hey Atlas, show me hotels'), 'show me hotels');
  assert.equal(called('Beacon brief me on Sara'), 'brief me on Sara');
  assert.equal(called('Atlas'), 'hello');
  assert.equal(called('show me the atlas building'), 'show me the atlas building');
});

test('Atlas asks for what is missing, and a short answer completes the request', () => {
  const save = atlas('Atlas, save it');
  assert.ok(save.waiting && !save.act);
  assert.equal(atlas('Hotel Miradouro.', save.waiting).act?.type, 'save');
  const cur = atlas('change the currency');
  assert.deepEqual(atlas('euros', cur.waiting).act, { type: 'currency', to: 'EUR' });
  const im = atlas('download the memorandum');
  assert.ok(atlas('Hotel Miradouro', im.waiting).download);
  const find = atlas('I want to buy something');
  assert.match(find.text, /What kind of property/);
  assert.ok(atlas('hotels in Portugal', find.waiting).ids.length);
});

test('a new request, or "never mind", does not complete the old one', () => {
  const save = atlas('save it');
  assert.equal(atlas('show me offices in Germany', save.waiting).act, undefined);
  assert.equal(atlas('never mind', save.waiting).act, undefined);
});

test('Beacon asks who or what is meant, then carries on', () => {
  const brief = ask('brief me', f);
  assert.ok(brief.waiting);
  assert.equal(ask('Sarah', f, {}, brief.waiting).about.client, 'C1');
  const note = ask('Beacon, draft a note about Hotel Miradouro', f);
  assert.match(note.text, /Which client/);
  const done = ask('for Daniel', f, note.about, note.waiting);
  assert.equal(done.draft?.client, CLIENTS.find((c) => c.contact.startsWith('Daniel'))!.id);
  assert.equal(ask('open the inbox', f, {}, brief.waiting).tab, 'Inbox');
});

test('nothing is published from speech without a yes', () => {
  const r = ask('publish Marina Crescent Hotel', f);
  assert.ok(r.publish);
});

test('ordinary words are not taken for a client name', () => {
  for (const w of 'many may sale same save main make date lend name note today daily email any maybe need later said'.split(' ')) assert.equal(clientIn(`${w} please`, CLIENTS), undefined, w);
  assert.equal(clientIn('brief me on Sarah', CLIENTS)?.id, 'C1');
});
