'use client';
import { useState } from 'react';
import { CLASSES, fit, REGIONS, USD_PER } from '../lib/search.ts';
import { useStore } from '../lib/store.tsx';
import type { Client, Criteria } from '../lib/types.ts';
import { Checks, Dialog } from './ui.tsx';

export function CriteriaDialog({ c, onClose }: { c: Client; onClose: () => void }) {
  const s = useStore();
  const rate = USD_PER[s.currency] * 1e6;
  const [v, set] = useState<Criteria>(c.criteria);
  const [price, setPrice] = useState([Math.round(v.minPriceUsd / rate), Math.round(v.maxPriceUsd / rate)]);
  const touched = price[0] !== Math.round(c.criteria.minPriceUsd / rate) || price[1] !== Math.round(c.criteria.maxPriceUsd / rate);
  const next = touched ? { ...v, minPriceUsd: price[0] * rate, maxPriceUsd: price[1] * rate } : v;
  const bad = !v.regions.length || !v.assetClasses.length || next.maxPriceUsd <= next.minPriceUsd;
  const inRegion = (r: string) => [...new Set(s.deals.filter((p) => p.region === r).map((p) => p.country))].sort();
  const choosable = v.regions.filter((r) => inRegion(r).length > 1);
  const n = s.deals.filter((p) => fit(p, next).full).length;
  return (
    <Dialog title="Edit my criteria" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!bad) { s.saveCriteria(c.id, next); onClose(); } }}>
        <Checks legend="Regions" options={REGIONS} value={v.regions} onChange={(regions) => set({ ...v, regions })} />
        {choosable.length > 0 && <details><summary>Choose countries (optional)</summary><div className="stack" style={{ marginTop: 12 }}>{choosable.map((r) => <Checks key={r} legend={`${r} (tick none for any country)`} options={inRegion(r)} value={v.countries?.[r] ?? []} onChange={(l) => set({ ...v, countries: { ...v.countries, [r]: l } })} />)}</div></details>}
        <Checks legend="Property" options={CLASSES} value={v.assetClasses} onChange={(assetClasses) => set({ ...v, assetClasses })} />
        <div className="grid2">
          <label className="f">Lowest price, {s.currency} million<input type="number" min={0} value={price[0]} onChange={(e) => setPrice([+e.target.value, price[1]])} /></label>
          <label className="f">Highest price, {s.currency} million<input type="number" min={1} value={price[1]} onChange={(e) => setPrice([price[0], +e.target.value])} /></label>
          <label className="f">Lowest net yield, %<input type="number" min={0} max={20} step={0.1} value={v.minYieldPct} onChange={(e) => set({ ...v, minYieldPct: +e.target.value })} /></label>
          <label className="f">Strategy<input value={v.strategy} onChange={(e) => set({ ...v, strategy: e.target.value })} /></label>
        </div>
        <div className="checks"><label><input type="checkbox" checked={v.freeholdOnly} onChange={(e) => set({ ...v, freeholdOnly: e.target.checked })} />Freehold only</label></div>
        <p className={bad ? 'watch' : 'ok'} aria-live="polite">{bad ? 'Choose at least one region and one asset class, and a highest price above the lowest.' : `${n} ${n === 1 ? 'property meets' : 'properties meet'} these today.`}</p>
        <div className="row"><button className="btn" disabled={bad}>Save my criteria</button><button type="button" className="btn plain" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}
