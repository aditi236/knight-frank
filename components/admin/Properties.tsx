'use client';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { CLASSES, fit, money, priceUsd, REGIONS, USD_PER } from '../../lib/search.ts';
import { blank, DEFAULT_PHOTO, EXAMPLE, fromCsv, problems } from '../../lib/csv.ts';
import { today, useStore } from '../../lib/store.tsx';
import type { Property } from '../../lib/types.ts';
import { missText, nearFor } from '../../lib/brief.ts';
import { kindOf } from '../DashboardParts.tsx';
import { bg, ClientMark, Dialog, shortClass } from '../ui.tsx';
import { MatchDialog } from './parts.tsx';

const STATUS: Record<string, string> = { live: 'Live', draft: 'Draft', archived: 'Archived' };

export function Properties() {
  const s = useStore();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(useSearchParams().get('status') ?? '');
  const [kind, setKind] = useState('');
  const [offer, setOffer] = useState<{ client: string; property: string }>();
  const [edit, setEdit] = useState<Property | null>(null);
  const [upload, setUpload] = useState(false);
  const [said, setSaid] = useState('');
  const rank = (p: Property) => ['draft', 'live', 'archived'].indexOf(p.status);
  const found = s.properties.filter((p) => (!kind || p.assetClass === kind) && `${p.name} ${p.city} ${p.country} ${p.assetClass}`.toLowerCase().includes(q.toLowerCase()));
  const list = found.filter((p) => !status || p.status === status).sort((a, b) => rank(a) - rank(b));
  const live = s.properties.filter((p) => p.status === 'live');

  function publish(p: Property, next: string) {
    const after = { ...p, status: next };
    const who = next === 'live' ? s.clients.filter((c) => fit(after, c.criteria).full).map((c) => c.contact) : [];
    s.saveProperties([after]);
    setSaid(next === 'live' ? `${p.name} is live. ${who.length ? `Deal Scout alerted ${who.join(', ')}, because it meets all of their criteria.` : 'It does not fully match any client, so nobody was alerted.'}` : `${p.name} is archived. Clients can no longer see it.`);
  }
  return (
    <>
      <div className="deskhead"><div><h1>Properties</h1><p className="grey">Publishing a property alerts every client whose criteria it meets.</p></div>
        <div className="row" data-guide="add"><button className="btn line" onClick={() => setUpload(true)}>Upload a spreadsheet</button><button className="btn" onClick={() => setEdit(blank(today()))}>Add a property</button></div></div>
      {said && <p className="ok" role="status">{said}</p>}
      <section className="slab" data-guide="demand"><h2>What clients want, and what we have</h2><p className="grey small">Useful when asking an owner to sell. Counts cover the sample clients only. Press one to filter the list.</p>
        <div className="demand">{CLASSES.map((x) => {
          const l = live.filter((p) => p.assetClass === x), want = s.clients.filter((c) => c.criteria.assetClasses.includes(x)).length;
          const gap = want > 0 && !l.some((p) => s.clients.some((c) => fit(p, c.criteria).full));
          return <button key={x} aria-pressed={kind === x} onClick={() => setKind(kind === x ? '' : x)}><b>{kindOf(x)}</b><span><em>{want}</em>{want === 1 ? 'client' : 'clients'}</span><span><em>{l.length}</em>live</span>{gap && <i className="tag amber">No full match</i>}</button>;
        })}</div>
      </section>
      <section className="slab">
        <div className="row finder" data-guide="find"><input className="in" type="search" aria-label="Find a property" placeholder="Find a property by name or place" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="seg" role="group" aria-label="Status">{[['', 'All'], ...Object.entries(STATUS)].map(([k, v]) => <button key={k} aria-pressed={status === k} onClick={() => setStatus(k)}>{v} {found.filter((p) => !k || p.status === k).length}</button>)}</div>
          {kind && <button className="text" onClick={() => setKind('')}>Show all asset classes</button>}</div>
        <div className="scroll" data-guide="list">{!list.length ? <p className="grey" style={{ padding: '26px 0 10px' }}>Nothing matches. Try another name or status.</p> : <table className="stock">
          <thead><tr><th>Property</th><th className="num">Price</th><th className="num">Yield</th><th>Status</th><th>Clients to call</th><th><span className="hide">Actions</span></th></tr></thead>
          <tbody>{list.map((p) => {
            const full = s.clients.filter((c) => fit(p, c.criteria).full), near = nearFor(p, s.clients);
            // Only live properties can be offered, so other names are plain text
            const chip = (c: (typeof full)[number], why: string, title: string, tone: string) => {
              const inside = <><ClientMark c={c} /><span>{c.contact.split(' ')[0]}<small>{why}</small></span></>;
              return p.status === 'live' ? <button key={c.id} className={`chip ${tone}`} title={`${title}. Press to send ${c.contact} this property`} onClick={() => setOffer({ client: c.id, property: p.id })}>{inside}</button> : <span key={c.id} className={`chip ${tone}`} title={title}>{inside}</span>;
            };
            return (
              <tr key={p.id}>
                <td><div className="who3"><i style={p.images[0] ? bg(p.images[0], 240) : undefined} aria-hidden="true" /><span><b>{p.name}</b><small>{p.city}, {p.country}</small><small>{shortClass(p.assetClass)}</small></span></div></td>
                <td className="num">{money(priceUsd(p), s.currency)}</td><td className="num">{p.netYieldPct.toFixed(1)}%</td>
                <td><span className={`tag ${p.status === 'live' ? '' : p.status === 'draft' ? 'amber' : 'clay'}`}>{STATUS[p.status]}</span>{p.confidential && <small className="private">Confidential</small>}</td>
                <td>{full.length + near.length ? <div className="chips2">{full.map((c) => chip(c, 'Full match', 'Meets all 5 criteria', 'good'))}{near.map((c) => chip(c, `Misses ${fit(p, c.criteria).missed[0].toLowerCase()}`, `Misses by one: ${missText(p, c, s.currency)}`, 'close'))}</div> : <span className="grey small">None</span>}</td>
                <td><div className="acts2">{p.status !== 'live' && <button className="btn slim" onClick={() => publish(p, 'live')}>Publish</button>}<button className="text" onClick={() => setEdit(p)}>Edit<span className="hide"> {p.name}</span></button>{p.status === 'live' && <button className="text mute" onClick={() => publish(p, 'archived')}>Archive<span className="hide"> {p.name}</span></button>}</div></td>
              </tr>
            );
          })}</tbody>
        </table>}</div>
      </section>
      {offer && <MatchDialog c={s.clients.find((c) => c.id === offer.client)!} property={offer.property} onClose={() => setOffer(undefined)} onSent={(t) => { setSaid(t); window.scrollTo({ top: 0 }); }} />}
      {edit && <PropertyForm start={edit} onClose={() => setEdit(null)} onSaved={setSaid} />}
      {upload && <Upload onClose={() => setUpload(false)} onSaved={setSaid} />}
    </>
  );
}

/** Makes an uploaded photo small enough to keep in the browser. */
async function shrink(file: File): Promise<string> {
  const pic = await createImageBitmap(file);
  const k = Math.min(1, 1000 / pic.width);
  const c = document.createElement('canvas');
  c.width = pic.width * k; c.height = pic.height * k;
  c.getContext('2d')!.drawImage(pic, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

function PropertyForm({ start, onClose, onSaved }: { start: Property; onClose: () => void; onSaved: (t: string) => void }) {
  const s = useStore();
  const [p, set] = useState(start);
  const [photoError, setPhotoError] = useState('');
  const isNew = !start.id;
  const up = (x: Partial<Property>) => set((n) => {
    const next = { ...n, ...x };
    if ('askingPrice' in x || 'netIncome' in x) next.netYieldPct = next.askingPrice > 0 ? Math.round((next.netIncome / next.askingPrice) * 1000) / 10 : 0;
    return next;
  });
  const issues = problems(p);
  const live = { ...p, status: 'live' };
  const matched = issues.length ? [] : s.clients.filter((c) => fit(live, c.criteria).full);
  const text = (k: 'name' | 'city' | 'country' | 'propertyType' | 'highlight' | 'watchPoint', label: string, hint?: string) => <label className="f">{label}<input value={p[k]} placeholder={hint} onChange={(e) => up({ [k]: e.target.value })} /></label>;
  const number = (k: 'askingPrice' | 'netIncome', label: string) => <label className="f">{label}<input type="number" min={0} value={p[k] || ''} onChange={(e) => up({ [k]: +e.target.value })} /></label>;
  const pickList = (k: 'region' | 'assetClass' | 'currency' | 'tenure', label: string, options: string[]) => <label className="f">{label}<select value={p[k]} onChange={(e) => up({ [k]: e.target.value })}>{options.map((o) => <option key={o}>{o}</option>)}</select></label>;

  function save(status: string) {
    if (issues.length) return;
    const known = s.properties.find((x) => x.city.toLowerCase() === p.city.trim().toLowerCase());
    const done: Property = {
      ...p, status, id: p.id || `KF-N${Date.now().toString(36)}`, summary: p.highlight, highlight: p.highlight || 'Description to follow', watchPoint: p.watchPoint || 'Details to be confirmed',
      images: p.images.length ? p.images : [DEFAULT_PHOTO[p.assetClass]], lat: Number.isFinite(p.lat) ? p.lat : known?.lat ?? NaN, lng: Number.isFinite(p.lng) ? p.lng : known?.lng ?? NaN,
      ...(start.askingPrice > p.askingPrice && !isNew && { previousPrice: start.askingPrice }), figuresDate: isNew || start.askingPrice !== p.askingPrice ? today() : p.figuresDate,
    };
    s.saveProperties([done]);
    const alerted = status === 'live' ? matched.filter((c) => start.status !== 'live' || !fit(start, c.criteria).full).map((c) => c.contact) : [];
    onSaved(`${p.name} is saved${status === 'live' ? ' and live' : ' as a draft'}.${alerted.length ? ` Deal Scout alerted ${alerted.join(', ')}.` : ''}`);
    onClose();
  }
  return (
    <Dialog wide title={isNew ? 'Add a property' : `Edit ${start.name}`} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); save('live'); }}>
        <div className="grid2">{text('name', 'Name')}{text('propertyType', 'Property type', 'For example: City hotel')}{text('city', 'City')}{text('country', 'Country')}{pickList('region', 'Region', REGIONS)}{pickList('assetClass', 'Asset class', CLASSES)}</div>
        <div className="grid2">{pickList('currency', 'Currency', Object.keys(USD_PER))}{pickList('tenure', 'Tenure', ['Freehold', 'Leasehold'])}{number('askingPrice', 'Asking price')}{number('netIncome', 'Net income a year')}
          <label className="f">Net yield, worked out for you<input readOnly value={p.netYieldPct ? `${p.netYieldPct}%` : ''} /></label>
          <label className="f">Size in square metres (optional)<input type="number" min={0} value={p.sizeSqm ?? ''} onChange={(e) => up({ sizeSqm: e.target.value ? +e.target.value : null })} /></label></div>
        {text('highlight', 'Main highlight')}{text('watchPoint', 'Main point to check')}
        <div className="grid2">
          <label className="f">Photo<input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { const d = await shrink(file); setPhotoError(''); up({ images: [d, ...p.images.slice(0, 2)] }); } catch { setPhotoError('That file could not be read as a photo.'); } }} />{photoError && <span className="watch small">{photoError}</span>}</label>
          <label className="f">Investment memorandum (PDF)<input type="file" accept=".pdf" onChange={(e) => up({ imFile: e.target.files?.[0]?.name })} /><span className="tiny grey" style={{ fontWeight: 400 }}>{p.imFile ? `On record: ${p.imFile}. ` : ''}The prototype records the file name only.</span></label>
        </div>
        <div className="checks"><label><input type="checkbox" checked={p.confidential} onChange={(e) => up({ confidential: e.target.checked })} />Confidential: hide the name until access is approved</label></div>
        {issues.length ? <p className="watch">To save, please fix: {issues.join('. ')}.</p> : <p className="ok" aria-live="polite">{matched.length ? `If published, this meets all of the criteria for ${matched.map((c) => c.contact).join(', ')}.` : 'This does not fully match any client today.'}</p>}
        <div className="row"><button className="btn" disabled={!!issues.length}>{start.status === 'live' ? 'Save changes' : 'Save and publish'}</button>{start.status !== 'live' && <button type="button" className="btn line" disabled={!!issues.length} onClick={() => save('draft')}>Save as draft</button>}<button type="button" className="btn plain" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}

function Upload({ onClose, onSaved }: { onClose: () => void; onSaved: (t: string) => void }) {
  const s = useStore();
  const [result, setResult] = useState<ReturnType<typeof fromCsv> | null>(null);
  const good = Array.isArray(result) ? result.filter((r) => !r.problems.length) : [];
  return (
    <Dialog wide title="Upload a spreadsheet" onClose={onClose}>
      <p>Save your spreadsheet as a CSV file. Every row is checked before anything is added, and new properties start as drafts.</p>
      <a className="text" download="knight-frank-property-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(EXAMPLE)}`}>Download the template</a>
      <label className="f">CSV file<input type="file" accept=".csv,text/csv" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setResult(fromCsv(await file.text(), today())); }} /></label>
      {typeof result === 'string' && <p className="watch" role="alert">{result}</p>}
      {Array.isArray(result) && <>
        <p aria-live="polite"><b>{good.length} ready to add</b>, {result.length - good.length} to fix</p>
        <ul className="list">{result.map((r, i) => <li key={i}><span><b>{r.property.name || `Row ${i + 2}`}</b><small>{r.problems.length ? r.problems.join('. ') : `${r.property.city} · ${r.property.netYieldPct}%`}</small></span><span className={`tag ${r.problems.length ? 'amber' : ''}`}>{r.problems.length ? 'Needs fixing' : 'Ready'}</span></li>)}</ul>
        <div className="row"><button className="btn" disabled={!good.length} onClick={() => { s.saveProperties(good.map((r) => r.property)); onSaved(`${good.length} ${good.length === 1 ? 'property was added as a draft' : 'properties were added as drafts'}. Publish when you are ready.`); onClose(); }}>Add {good.length} as drafts</button></div>
      </>}
    </Dialog>
  );
}
