'use client';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { fit, incomeUsd, money, priceUsd } from '../lib/search.ts';
import { useMemorandum } from './Memo.tsx';
import { useStore } from '../lib/store.tsx';
import type { Client, Currency, Holding, Property } from '../lib/types.ts';
import { AdviserPhoto, Badge, Icon, type IconName } from './Icon.tsx';
import { bg, day, Dialog, Heart, size, Tip, YIELD } from './ui.tsx';

/** A short name for a kind of property, for places with little room. */
export const kindOf = (c: string) => (c.startsWith('Industrial') ? 'Industrial' : c);

/** Extra facts over a photo, shown when it is pointed at or reached with the keyboard. The pop-up has them too, for touch screens. */
const More = ({ name, rows }: { name: string; rows: [string, string][] }) => <span className="more" aria-hidden="true"><b>{name}</b>{rows.map(([k, v]) => <span key={k}><i>{k}</i><em>{v}</em></span>)}</span>;

export const leaseYear = (h: Holding) => Number(/\d{4}/.exec(h.leaseExpiry)?.[0]);
/** Where a property sits on the My portfolio page. */
export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** One property the client owns, as a photo: what it is worth, what it has gained or lost, and when its lease ends. */
export function OwnedCard({ h }: { h: Holding }) {
  const { currency } = useStore();
  const gain = h.valueUsd - h.paidUsd;
  const year = leaseYear(h);
  const lease = h.leaseExpiry.startsWith('Operator') ? `Operator to ${year}` : year <= new Date().getFullYear() + 1 ? `Lease expires ${year}` : `Leased to ${year}`;
  return (
    <Link className="pcard" href={`/portfolio#${slug(h.name)}`}>
      <i className="pic" style={bg(h.image, 700)} aria-hidden="true" />
      <span className={`fitb ${gain < 0 ? 'part' : 'gain'}`}>{change(gain, currency)}<span className="hide"> change in value</span></span>
      <span className="cap"><b>{h.name}</b><small><Icon name="pin" size={15} />{h.city}</small><span className="figs ends"><em>{money(h.valueUsd, currency)}</em><small>{lease}</small></span></span>
      <More name={h.name} rows={[['Purchase price', money(h.paidUsd, currency)], ['Current value', money(h.valueUsd, currency)], ['Yearly income', money(h.incomeUsd, currency)], ['Yield', `${((h.incomeUsd / h.valueUsd) * 100).toFixed(1)}%`]]} />
    </Link>
  );
}
export const change = (usd: number, c: Currency) => `${usd < 0 ? '−' : '+'}${money(Math.abs(usd), c)}`;

/** A recommended property as a photo, with only what a client needs to decide whether to look closer. */
export function PhotoCard({ p, met, why, onOpen }: { p: Property; met: number; why: string; onOpen: () => void }) {
  const { currency } = useStore();
  return (
    <button className="pcard" aria-haspopup="dialog" onClick={onOpen}>
      <i className="pic" style={bg(p.images[0], 700)} aria-hidden="true" />
      <span className={`fitb ${met === 5 ? '' : 'part'}`}>{met === 5 ? <><Icon name="check" size={16} />Full match</> : `${met} of 5`}</span>
      <span className="cap"><b>{p.name}</b><small><Icon name="pin" size={15} />{p.city}</small><span className="figs"><em>{money(priceUsd(p), currency)}</em><em>{p.netYieldPct.toFixed(1)}% yield</em></span><small className="whyline">{why}</small></span>
      <More name={p.name} rows={[['Yearly income', money(incomeUsd(p), currency)], ['Property type', p.propertyType], ['Tenure', p.tenure], ['Size', size(p)]]} />
    </button>
  );
}

/** Shares of a whole as a ring, largest first. With `show`, pointing at a part puts its amount in the middle. */
export function Ring({ parts, label, size = 120, show }: { parts: [string, number][]; label?: ReactNode; size?: number; show?: (name: string, value: number) => ReactNode }) {
  const [at, setAt] = useState<number>();
  const total = parts.reduce((n, [, v]) => n + v, 0);
  const share = parts.map(([, v]) => (v / total) * 100);
  const on = (i: number) => (show ? { onPointerEnter: () => setAt(i), onPointerLeave: () => setAt(undefined) } : {});
  const part = at === undefined ? undefined : parts[at];
  return (
    <div className={`ringbox ${part ? 'picked' : ''}`}>
      <div className="ring" style={{ maxWidth: size }}><svg viewBox="0 0 42 42" aria-hidden="true">{share.map((v, i) => <circle key={parts[i][0]} className={`c${i} ${at === i ? 'on' : ''}`} {...on(i)} cx="21" cy="21" r="17" pathLength="100" strokeDasharray={`${Math.max(v - (parts.length > 1 ? 1.2 : 0), 0)} 100`} strokeDashoffset={-share.slice(0, i).reduce((a, b) => a + b, 0)} />)}</svg>{label && <b aria-live="polite">{part && show ? show(part[0], part[1]) : label}</b>}</div>
      <ul>{parts.map(([k], i) => <li key={k} className={at === i ? 'on' : ''} {...on(i)} {...(show && { tabIndex: 0, onFocus: () => setAt(i), onBlur: () => setAt(undefined) })}><i className={`c${i}`} /><span>{k}</span><b>{Math.round(share[i])}%</b></li>)}</ul>
    </div>
  );
}

const ICONS: Record<string, IconName> = { 'New match': 'star', 'Broker match': 'star', 'Deal changed': 'tag', 'Price change': 'tag', 'Document added': 'file', 'Access approved': 'key', 'Criteria changed': 'sliders', 'Lease news': 'calendar', 'Lease expiry': 'calendar', 'Reply from your adviser': 'chat' };
/** A reply or a pick comes from a person, so it shows the adviser's face. */
export function UpdateMark({ label }: { label: string }) {
  return label === 'Reply from your adviser' || label === 'Broker match' ? <AdviserPhoto size={40} /> : <Badge name={ICONS[label] ?? 'bell'} tone="rose" />;
}

/** A dashboard card: a heading that opens the whole thing, a status, the latest details and one action. */
export function FootCard({ 'data-guide': guide, icon, title, tag, action, onOpen, children }: { 'data-guide'?: string; icon: IconName; title: string; tag?: ReactNode; action?: ReactNode; onOpen: () => void; children: ReactNode }) {
  return (
    <section className="fcard" data-guide={guide}>
      <header><button className="fhead" aria-haspopup="dialog" onClick={onOpen}><Icon name={icon} size={20} /><h2>{title}</h2><Icon name="next" size={18} /></button>{tag}{action}</header>
      {children}
    </section>
  );
}

/** A quick look at one property, without leaving the dashboard. */
export function QuickLook({ p, c, because, onEnquire, onClose }: { p: Property; c: Client; because?: string; onEnquire: () => void; onClose: () => void }) {
  const s = useStore();
  const f = fit(p, c.criteria);
  const pick = s.picks.find((x) => x.clientId === c.id && x.propertyId === p.id);
  return (
    <Dialog title={p.name} onClose={onClose}>
      <p className="grey">{p.city}, {p.country} · {p.propertyType} · {p.tenure}</p>
      <div className="look"><div role="img" aria-label="Illustrative photograph" style={bg(p.images[0], 900)} /><Heart p={p} /></div>
      <dl className="nums4">
        <div><Badge name="coins" /><dt>Price</dt><dd>{money(priceUsd(p), s.currency)}</dd></div><div><Badge name="percent" tone="rose" /><dt><Tip text={YIELD}>Net yield</Tip></dt><dd className="hot">{p.netYieldPct.toFixed(1)}%</dd></div>
        <div><Badge name="calendar" /><dt>Income a year</dt><dd>{money(incomeUsd(p), s.currency)}</dd></div><div><Badge name="area" /><dt>Size</dt><dd>{size(p)}</dd></div>
      </dl>
      <p className={`why ${f.full ? '' : 'part'}`} style={{ margin: 0 }}>{f.full ? 'Meets all 5 of your criteria' : `Meets ${f.met} of 5. Misses: ${f.missed.join(', ').toLowerCase()}`}{because && <small>{because}</small>}</p>
      {pick && <p className="why pick says" style={{ margin: 0 }}><AdviserPhoto size={40} /><span><b>Layla says:</b> {pick.note}</span></p>}
      <p><b style={{ fontWeight: 600 }}>Worth checking:</b> {p.watchPoint}.</p>
      <div className="row"><Link className="btn" href={`/property/${p.id}`}>See full details</Link><button className="btn line" onClick={onEnquire}>Prepare an enquiry</button></div>
    </Dialog>
  );
}

export function splitBy(list: Holding[], key: (h: Holding) => string): [string, number][] {
  return Object.entries(list.reduce<Record<string, number>>((m, h) => ({ ...m, [key(h)]: (m[key(h)] ?? 0) + h.valueUsd }), {})).sort((a, b) => b[1] - a[1]);
}

/** "Investment memorandum: Hotel Miradouro" becomes "Hotel Miradouro". */
const shortName = (x: string) => { const y = x.split(': ').at(-1)!; return y[0].toUpperCase() + y.slice(1); };
interface Paper { id: string; name: string; short: string; kind: string; at: string; status: string; tone: string; href: string; memo?: string }
/** Open access requests, then documents. */
export function usePapers(c: Client): Paper[] {
  const s = useStore();
  return [
    ...s.access.filter((a) => a.clientId === c.id && a.status === 'requested').map((a) => ({ id: a.id, name: 'Access request', short: s.deals.find((p) => p.id === a.propertyId)?.name ?? 'Private sale', kind: 'Access request', at: a.at, status: 'With Layla', tone: 'amber', href: `/property/${a.propertyId}` })),
    ...s.docs.filter((d) => d.clientId === c.id).map((d) => ({ id: d.id, name: d.name, short: shortName(d.name), kind: d.kind === 'Memorandum' ? 'Memorandum' : d.kind, at: d.at, status: d.status, tone: d.status === 'New' ? 'red' : 'clay', href: `/property/${d.propertyId}`, memo: d.kind === 'Memorandum' ? d.propertyId : undefined })),
  ];
}

/** A document in a list. A memorandum downloads; anything else opens its property. */
export function PaperLink({ d, className, children }: { d: Paper; className?: string; children: ReactNode }) {
  const memo = useMemorandum();
  return d.memo ? <button className={className} disabled={memo.busy} title="Download as a PDF" onClick={() => memo.download(d.memo!)}>{children}</button> : <Link className={className} href={d.href}>{children}</Link>;
}

/** The client's questions and Layla's answers. What they look at is used for matching, but it is not listed back to them. */
export function EnquiriesDetail({ c, onAsk }: { c: Client; onAsk: () => void }) {
  const s = useStore();
  const mine = s.enquiries.filter((e) => e.clientId === c.id);
  // Reading the replies here clears their red dots
  const fresh = s.updates.filter((u) => u.clientId === c.id && u.section === 'activity' && !u.read).map((u) => u.id).join();
  const { markRead } = s;
  useEffect(() => { if (fresh) markRead(fresh.split(',')); }, [fresh, markRead]);
  return (
    <>
      {!mine.length ? <p className="grey">Your enquiries and Layla&rsquo;s replies will appear here.</p> : mine.map((e) => (
        <div key={e.id} style={{ borderBottom: '1px solid var(--line)', paddingBottom: 16 }}>
          <div className="row between"><b style={{ fontWeight: 600 }}>About {e.topic}</b><span className={`tag ${e.reply ? '' : 'amber'}`}>{e.reply ? `Answered ${day(e.repliedAt!)}` : 'Waiting for a reply'}</span></div>
          <p className="small grey" style={{ margin: '6px 0' }}>{e.message}</p>
          {e.reply && <p className="ok says"><AdviserPhoto size={40} /><span style={{ whiteSpace: 'pre-line' }}><b>Layla:</b> {e.reply}</span></p>}
        </div>
      ))}
      <div className="row"><button className="btn" onClick={onAsk}>Ask Layla a question</button></div>
    </>
  );
}
