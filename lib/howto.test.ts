import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLIENTS, PICKS, WHATSAPP } from '../data/clients.ts';
import { fromModel as atlasModel, understand, type Context, type ModelIntent } from './assistant.ts';
import { ask, fromModel, requestFor, type DeskFacts } from './desk.ts';
import { CLIENT_HOW, howFor, STAFF_HOW } from './howto.ts';
import { EMPTY } from './search.ts';
import type { Property } from './types.ts';

const properties = JSON.parse(readFileSync('data/properties.json', 'utf8')) as Property[];
const f: DeskFacts = { clients: CLIENTS, properties, whatsapp: WHATSAPP, enquiries: [], access: [], picks: PICKS, currency: 'USD' };
const ctx = { deals: properties.filter((p) => p.status === 'live'), client: CLIENTS[0], currency: 'USD', previous: { ...EMPTY }, lastIds: [], shortlist: [], picks: [], viewed: [], updates: [] } as Context;

test('each help question finds its own answer, and each suggested next step works', () => {
  for (const h of STAFF_HOW) {
    assert.equal(howFor(h.q, STAFF_HOW)?.key, h.key, h.q);
    assert.equal(ask(h.q, f).text, h.text, h.q);
    if (h.next) assert.doesNotMatch(ask(h.next, f).text, /did not understand/, h.next);
  }
  for (const h of CLIENT_HOW) {
    assert.equal(howFor(h.q, CLIENT_HOW)?.key, h.key, h.q);
    assert.equal(understand(h.q, ctx).how, h.key, h.q);
    if (h.next) assert.ok(!['unknown', 'how'].includes(understand(h.next, ctx).kind), h.next);
  }
});

test('everyday help questions are answered, and tasks are still tasks', () => {
  assert.match(ask('What is the purpose of the Clients tab?', f).text, /^Clients shows/);
  assert.match(ask('where do I upload a csv', f).text, /Upload a spreadsheet/);
  assert.match(ask('where can I see what the agents did', f).text, /^Agent activity/);
  assert.equal(understand('where are my documents?', ctx).how, 'documents');
  assert.equal(understand('how do I get in touch with my adviser', ctx).how, 'contact');
  // Doing something is not a help question
  assert.equal(ask('Open Clients', f).tab, 'Clients');
  assert.match(ask('What can I offer Sara?', f).text, /Sara/);
  assert.equal(understand('Show my documents', ctx).kind, 'open');
  assert.equal(understand('where can I find hotels in Dubai', ctx).kind, 'search');
  assert.equal(understand('what is net yield', ctx).kind, 'explain');
});

test('Claude can only choose a help answer from the lists', () => {
  assert.equal(requestFor(fromModel({ action: 'how', how: 'upload' }, f)!, f), STAFF_HOW.find((h) => h.key === 'upload')!.q);
  assert.equal(fromModel({ action: 'how', how: 'make something up' }, f), undefined);
  const m = { kind: 'how', how: 'compare', change: 'new' } as unknown as ModelIntent;
  assert.equal(atlasModel(m, ctx)?.how, 'compare');
  assert.equal(atlasModel({ ...m, how: 'nonsense' }, ctx), null);
});
