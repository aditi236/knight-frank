'use client';
import { REGIONS } from '../lib/search.ts';
import { bg } from './ui.tsx';

const PHOTO: Record<string, string> = {
  Asia: '1525625293386-3f8f99389edd', Australia: '1506973035872-a4ec16b8e8d9', Europe: '1499856871958-5b9627545d1a', UK: '1513635269975-59663e0ac1ad',
  USA: '1496442226666-8d4d0e62e6e9', Africa: '1580060839134-75a5edca2e99', 'Middle East': '1518684079-3c830dcef090', 'Rest of the World': '1483729558449-99ef09a8c325',
};

/** Tick as many regions as you like. */
export function RegionTiles({ counts, value, onToggle, onOnly }: { counts: Record<string, number>; value: string[]; onToggle: (r: string) => void; onOnly: (r: string) => void }) {
  return (
    <div className="regions">
      {REGIONS.map((r) => {
        const label = <span>{r}<small>{counts[r] ?? 0} {counts[r] === 1 ? 'property' : 'properties'}</small></span>;
        const on = value.includes(r);
        return <div key={r} className="cell"><button className="region" aria-pressed={on} onClick={() => onToggle(r)} style={bg(PHOTO[r], 500)}><i className="tick" aria-hidden="true">{on ? '✓' : ''}</i>{label}</button>
          {/* One click to switch, instead of ticking one and unticking the other */}
          {!on && value.length > 0 && <button className="only" aria-label={`Show only ${r}`} onClick={() => onOnly(r)}>Only</button>}</div>;
      })}
    </div>
  );
}
