import assert from 'node:assert/strict';
import { test } from 'node:test';
import seed from '../data/properties.json' with { type: 'json' };
import { fileName, memorandum, photoSpaces } from './memorandum.ts';
import { widthOf, wrap } from './pdf.ts';
import type { Property } from './types.ts';

const deals = seed as unknown as Property[];
const who = { organisation: 'Test Office', adviser: 'Layla Haddad', on: '2026-12-16' };
const photos = (n: number) => Array.from({ length: n }, (_, i) => ({ bytes: new Uint8Array([255, 216, i, 255, 217]), w: 10, h: 10 }));
const read = (p: Property, n: number) => Buffer.from(memorandum(p, deals, 'USD', photos(n), who)).toString('latin1');

test('every memorandum holds its photos, its price and the sample notice', () => {
  for (const p of deals) {
    const pdf = read(p, p.images.length);
    assert.ok(pdf.startsWith('%PDF-1.4') && pdf.endsWith('%%EOF\n'), p.name);
    assert.equal(pdf.match(/\/Subtype \/Image/g)?.length, p.images.length, p.name);
    for (let i = 0; i < p.images.length; i++) assert.ok(pdf.includes(`/P${i} Do`), `${p.name} photo ${i + 1}`);
    assert.ok(pdf.includes('Sample document.') && pdf.includes('Asking price'), p.name);
    assert.ok(!/NaN|undefined|Infinity/.test(pdf), p.name);
  }
});
test('the file index points at each object', () => {
  const pdf = read(deals[0], 5);
  const starts = [...pdf.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  starts.forEach((at, i) => assert.ok(pdf.slice(at).startsWith(`${i + 1} 0 obj`)));
  assert.equal(Number(/startxref\n(\d+)/.exec(pdf)![1]), pdf.indexOf('xref\n0 '));
});
test('it still works without photos, and extra photos get another page', () => {
  assert.match(read(deals[0], 0), /\/Count 2 /);
  assert.match(read(deals[0], 5), /\/Count 3 /);
  assert.equal(photoSpaces(5).length, 5);
});
test('long lines wrap inside the page, and the file name is safe', () => {
  for (const l of wrap(deals.map((p) => p.name).join(' '), 300, 11)) assert.ok(widthOf(l, 11) <= 300);
  assert.equal(fileName({ ...deals[0], name: 'A/B: "Test" House' }), 'A B Test House - Investment memorandum.pdf');
});
