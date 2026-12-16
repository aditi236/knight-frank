import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLIENT, STAFF } from './guide.ts';

test('every help guide entry points to a marked section, and every mark is explained', () => {
  const source = ['app', 'components'].flatMap((d) => readdirSync(d, { recursive: true }).map((f) => `${d}/${f}`)).filter((f) => f.endsWith('.tsx')).map((f) => readFileSync(f, 'utf8')).join('\n');
  const marked = new Set([...source.matchAll(/data-guide="([\w-]+)"/g)].map((m) => m[1]));
  const tabs = /const TABS = \[(.*?)\]/.exec(source)![1].split(', ').map((t) => `tab-${t.slice(1, -1)}`);
  const told = new Set([...CLIENT, ...STAFF].flatMap((g) => g.steps.map((s) => s.key)));
  assert.deepEqual([...told].sort(), [...marked, ...tabs].sort());
});
