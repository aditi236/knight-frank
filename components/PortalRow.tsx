'use client';
import Link from 'next/link';
import { money, priceUsd } from '../lib/search.ts';
import { useStore } from '../lib/store.tsx';
import type { Property } from '../lib/types.ts';
import { bg, FitTag } from './ui.tsx';

/** A property in a narrow space, beside the map. */
export function Row({ p }: { p: Property }) {
  const { currency } = useStore();
  return (
    <Link className="spot" href={`/property/${p.id}`}><i style={bg(p.images[0], 500)} aria-hidden="true" /><FitTag p={p} />
      <b>{p.name}</b><span>{money(priceUsd(p), currency)}<em>{p.netYieldPct.toFixed(1)}% yield</em></span></Link>
  );
}
