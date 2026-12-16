import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLIENTS, WHATSAPP } from '../data/clients.ts';
import { detailsFor, marked, toReview, withPatch } from './whatsapp.ts';

test('every detail quotes words that are really in the message', () => {
  for (const m of WHATSAPP) {
    for (const d of m.details) assert.ok(m.text.includes(d.words), `${m.id}: ${d.words}`);
    assert.equal(marked(m).map((x) => x.text).join(''), m.text);
    assert.equal(marked(m).filter((x) => x.used).length, m.details.length, m.id);
    assert.equal(!!m.clientId, m.details.length > 0, 'a message with details belongs to a client');
  }
});

test('only added details reach a client record, and removed ones leave it', () => {
  const m = WHATSAPP.find((x) => !x.added && x.clientId)!;
  const before = detailsFor(WHATSAPP, m.clientId!).length;
  const added = WHATSAPP.map((x) => (x === m ? { ...x, added: true } : x));
  assert.equal(detailsFor(added, m.clientId!).length, before + m.details.length);
  const removed = added.map((x) => (x.id === m.id ? { ...x, details: x.details.map((d) => ({ ...d, removed: true })) } : x));
  assert.equal(detailsFor(removed, m.clientId!).length, before);
});

test('a criteria change adds a region and keeps the others', () => {
  const c = CLIENTS[0].criteria;
  const uk = toReview(WHATSAPP, 'C1').find((d) => d.patch?.regions)!;
  assert.deepEqual(withPatch(c, uk.patch!).regions, [...c.regions, 'UK']);
  assert.equal(withPatch(c, uk.patch!).maxPriceUsd, c.maxPriceUsd);
});
