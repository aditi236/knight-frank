'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { draftFor } from '../lib/assistant.ts';
import { money, priceUsd } from '../lib/search.ts';
import { useStore } from '../lib/store.tsx';
import type { Property, Update } from '../lib/types.ts';
import { AdviserPhoto, Icon } from './Icon.tsx';
import { UpdateMark } from './DashboardParts.tsx';
import { bg, day, Dialog, EnquiryDialog } from './ui.tsx';

/** The client's messages, newest first. Read ones stay, without the red dot. */
export function useMessages() {
  const s = useStore();
  const all = s.updates.filter((u) => u.clientId === s.client?.id).sort((a, b) => b.at.localeCompare(a.at));
  return { all, unread: all.filter((u) => !u.read) };
}

function Picture({ u }: { u: Update }) {
  const p = useStore().deals.find((x) => x.id === u.propertyId);
  return p && u.section !== 'documents' ? <i className="shot" style={bg(p.images[0], 200)} aria-hidden="true" /> : <span className="shot"><UpdateMark label={u.label} /></span>;
}

/** Enough of each message to understand it without opening it. */
function Previews({ onOpen }: { onOpen: (u: Update) => void }) {
  const { all } = useMessages();
  if (!all.length) return <div className="quiet"><AdviserPhoto size={96} /><h3>You are up to date</h3><p className="grey">New properties, documents and replies from Layla will appear here.</p></div>;
  return (
    <ul className="previews">{all.map((u) => (
      <li key={u.id}><button aria-haspopup="dialog" className={u.read ? 'seen' : ''} onClick={() => onOpen(u)}><Picture u={u} /><span><b>{!u.read && <i className="dot" title="New" />}{u.title}</b><small>{u.body}</small></span></button></li>
    ))}</ul>
  );
}

/** One message in full. */
function MessageDialog({ u, onEnquire, onClose }: { u: Update; onEnquire: (p?: Property) => void; onClose: () => void }) {
  const s = useStore();
  const p = s.deals.find((x) => x.id === u.propertyId);
  return (
    <Dialog title={u.title} onClose={onClose}>
      <p className="grey">{day(u.at)}</p>
      {p && <div className="look"><div role="img" aria-label="Illustrative photograph" style={bg(p.images[0], 900)} /></div>}
      <p style={{ fontSize: 17 }}>{u.body}</p>
      {p && <p className="row grey"><span><Icon name="pin" size={17} /> {p.city}, {p.country}</span><span>{money(priceUsd(p), s.currency)}</span><span>{p.netYieldPct.toFixed(1)}% yield</span></p>}
      <div className="row">{/* Demo data saved by an earlier version used # addresses */}<Link className="btn" href={u.href.replace('/dashboard#', '/dashboard?open=')} onClick={onClose}>{u.button}</Link><button className="btn line" onClick={() => onEnquire(p)}>Ask Layla about this</button></div>
    </Dialog>
  );
}

/** The bell on every client page. Pointing at it shows the messages, and pressing it keeps them open. */
export function Bell({ onOpen }: { onOpen: () => void }) {
  const s = useStore();
  const { all, unread } = useMessages();
  const [shown, setShown] = useState<'hover' | 'pinned'>();
  const [message, setMessage] = useState<string>();
  const [enquiry, setEnquiry] = useState<{ property?: Property; draft: string }>();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const later = (f: () => void, ms: number) => { clearTimeout(wait.current); wait.current = setTimeout(f, ms); };
  const set = (x?: 'hover' | 'pinned') => { clearTimeout(wait.current); setShown(x); };
  useEffect(() => () => clearTimeout(wait.current), []);
  useEffect(() => {
    if (!shown) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setShown(undefined); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (box.current?.contains(document.activeElement)) button.current?.focus(); setShown(undefined); } };
    addEventListener('pointerdown', out);
    addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc); };
  }, [shown]);
  const u = all.find((x) => x.id === message);
  return (
    <>
      <div className="bellbox" ref={box}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') later(() => setShown((x) => x ?? 'hover'), 150); }}
        onPointerLeave={() => later(() => setShown((x) => (x === 'hover' ? undefined : x)), 300)}
        onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) set(); }}>
        <button ref={button} className={`bell ${unread.length ? 'has' : ''}`} data-guide="bell" aria-expanded={!!shown} aria-label={`What’s new: ${unread.length} unread`} onClick={() => { if (shown === 'pinned') return set(); onOpen(); set('pinned'); }}><Icon name="bell" size={24} />{unread.length > 0 && <span>{unread.length}<span className="words"> new {unread.length === 1 ? 'message' : 'messages'}</span></span>}</button>
        {shown && <section className="bellpanel" aria-label="What’s new">
          <header><h2>What’s new</h2>{unread.length > 0 && <><span className="num1">{unread.length}</span><button className="text" onClick={() => s.markRead(unread.map((x) => x.id))}>Mark all as read</button></>}</header>
          <Previews onOpen={(x) => { s.markRead([x.id]); set(); setMessage(x.id); }} />
        </section>}
      </div>
      {u && createPortal(<MessageDialog key={u.id} u={u} onClose={() => setMessage(undefined)} onEnquire={(p) => { setMessage(undefined); setEnquiry(p ? { property: p, draft: draftFor(s.client!, p) } : { draft: `I have a question about this message: “${u.title}”.` }); }} />, document.body)}
      {enquiry && createPortal(<EnquiryDialog {...enquiry} onClose={() => setEnquiry(undefined)} />, document.body)}
    </>
  );
}
