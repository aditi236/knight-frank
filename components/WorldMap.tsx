'use client';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { useMemo, useState } from 'react';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';
import type { Property } from '../lib/types.ts';
import { Row } from './PortalRow.tsx';

const W = 1150, H = 600;
const topo = world as unknown as Topology<{ countries: GeometryCollection }>;
const land = feature(topo, topo.objects.countries);

/** Real country outlines (Natural Earth). Zooms to the results; one dot per city. */
export default function WorldMap({ list }: { list: Property[] }) {
  const [city, setCity] = useState<string | null>(null);
  const places = useMemo(() => {
    const m = new Map<string, Property[]>();
    for (const p of list) if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) m.set(p.city, [...(m.get(p.city) ?? []), p]);
    return [...m.values()];
  }, [list]);
  const { outline, spots } = useMemo(() => {
    const projection = geoNaturalEarth1();
    const points = { type: 'MultiPoint' as const, coordinates: places.map(([p]) => [p.lng, p.lat]) };
    const wide = new Set(list.map((p) => p.region)).size > 3 || !places.length;
    if (wide) projection.fitExtent([[10, 10], [W - 10, H + 70]], { type: 'Sphere' });
    else {
      projection.fitExtent([[220, 110], [W - 220, H - 110]], points);
      if (projection.scale() > 2200 || !Number.isFinite(projection.scale())) {
        projection.scale(2200).translate([0, 0]);
        const xy = points.coordinates.map((c) => projection(c as [number, number])!);
        const mid = (i: number) => (Math.min(...xy.map((q) => q[i])) + Math.max(...xy.map((q) => q[i]))) / 2;
        projection.translate([W / 2 - mid(0), H / 2 - mid(1)]);
      }
    }
    projection.clipExtent([[0, 0], [W, H]]);
    // Nudge dots apart where cities sit close together, so each can be pressed
    const spots = places.map((ps) => { const [x, y] = projection([ps[0].lng, ps[0].lat]) ?? [0, 0]; return { ps, x, y }; });
    for (let k = 0; k < 40; k++) for (const a of spots) for (const b of spots) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.1;
      if (a !== b && d < 31) { const push = (31 - d) / 4; a.x -= (dx / d) * push; a.y -= (dy / d) * push; b.x += (dx / d) * push; b.y += (dy / d) * push; }
    }
    return { outline: geoPath(projection)(land) ?? '', spots };
  }, [places, list]);
  const open = places.find((ps) => ps[0].city === city);
  return (
    <div className="mapview" data-guide="results">
      <div className="map"><svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Map of results. Choose a city to see its properties.">
        <path className="land" d={outline} />
        {spots.map(({ ps, x, y }) => {
          const pick = () => setCity(ps[0].city);
          return (
            <g key={ps[0].city} role="button" tabIndex={0} className={ps[0].city === city ? 'sel' : ''} transform={`translate(${x},${y})`} aria-label={`${ps[0].city}, ${ps.length} ${ps.length === 1 ? 'property' : 'properties'}`} onClick={pick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}>
              <title>{ps[0].city}</title><circle r={15} /><text y={4}>{ps.length}</text>
              {/* Name a city only where the label has clear space */}
              {(ps[0].city === city || !spots.some((o) => o.ps !== ps && Math.abs(o.x - x) < 70 && Math.abs(o.y + 10 - y) < 26)) && <text className="cityname" y={-21}>{ps[0].city}</text>}
            </g>
          );
        })}
      </svg></div>
      <div className="slab spots" aria-live="polite">
        {open ? <><button className="text" onClick={() => setCity(null)}>‹ All cities</button><h3>{open[0].city}</h3><p className="grey small">{open[0].country} · {open.length} {open.length === 1 ? 'property' : 'properties'}</p><ul>{open.map((p) => <li key={p.id}><Row p={p} /></li>)}</ul></>
          : <><h3>Choose a city</h3><p className="grey small">Press a dot on the map, or a name here. Close cities are moved slightly apart.</p><ul>{[...places].sort((a, b) => b.length - a.length || a[0].city.localeCompare(b[0].city)).map((ps) => <li key={ps[0].city}><button onClick={() => setCity(ps[0].city)}><span><b>{ps[0].city}</b><small>{ps[0].country}</small></span><em>{ps.length}</em></button></li>)}</ul></>}
      </div>
    </div>
  );
}
