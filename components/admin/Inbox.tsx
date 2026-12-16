'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { draftReply } from '../../lib/brief.ts';
import { useStore } from '../../lib/store.tsx';
import { toReview } from '../../lib/whatsapp.ts';
import { AdviserPhoto, Badge, Icon, type IconName } from '../Icon.tsx';
import { ClientMark, day } from '../ui.tsx';
import { DealRow, tabLink, useUnsent, useWaiting } from './parts.tsx';

/** The adviser's first page: what needs doing today, then one queue with the details beside it. */
export function Inbox() {
  const s = useStore();
  const { inbox, changes } = useWaiting()();
  const [chosen, setChosen] = useState<string>();
  // Edits are kept while moving between messages
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [said, setSaid] = useState('');
  const pane = useRef<HTMLDivElement>(null);
  const who = (id: string) => s.clients.find((c) => c.id === id)!;
  const deal = (id?: string) => s.properties.find((p) => p.id === id);

  const queue: { id: string; clientId: string; propertyId?: string; at: string; kind: string; about: string }[] = [
    ...s.access.filter((a) => a.status === 'requested').map((a) => ({ id: a.id, clientId: a.clientId, propertyId: a.propertyId, at: a.at, kind: 'Access request', about: deal(a.propertyId)?.name ?? 'Private sale' })),
    ...s.enquiries.filter((e) => !e.reply).map((e) => ({ id: e.id, clientId: e.clientId, propertyId: e.propertyId, at: e.at, kind: 'Enquiry', about: deal(e.propertyId)?.name ?? 'General question' })),
  ];
  const done = s.enquiries.filter((e) => e.reply);
  const answered = done.find((e) => e.id === chosen);
  const item = answered ? undefined : queue.find((q) => q.id === chosen) ?? queue[0];
  const left = useUnsent(), unsent = s.clients.reduce((n, c) => n + left(c), 0);
  const review = s.clients.find((c) => toReview(s.whatsapp, c.id).length);
  const drafts = s.properties.filter((p) => p.status === 'draft').length;
  const tiles: [string, number, string, IconName, string?][] = [
    ['Waiting for you', inbox, inbox ? 'Messages and requests' : 'Nothing to answer', 'chat'],
    ['Criteria to review', changes, 'From your WhatsApp notes', 'sliders', tabLink('Clients', review ? `&client=${review.id}` : '')],
    [unsent === 1 ? 'Match to send' : 'Matches to send', unsent, 'Full matches not sent yet', 'star', tabLink('Clients')],
    [drafts === 1 ? 'Draft to publish' : 'Drafts to publish', drafts, 'Not visible to clients', 'building', tabLink('Properties', '&status=draft')],
  ];
  const open = (id: string) => { setChosen(id); setSaid(''); if (window.innerWidth <= 900) setTimeout(() => pane.current?.scrollIntoView({ block: 'start' }), 50); };

  const c = item && who(item.clientId), p = item && deal(item.propertyId);
  const enquiry = item && s.enquiries.find((e) => e.id === item.id);
  const draft = enquiry && c ? draftReply(c, p, s.access.some((a) => a.clientId === c.id && a.propertyId === p?.id && a.status === 'approved')) : '';
  const text = item ? edits[item.id] ?? draft : '';
  const finish = (t: string) => { setChosen(undefined); setSaid(t); };
  return (
    <>
      <div className="deskhead"><AdviserPhoto size={60} /><div><h1>Good to see you, Layla</h1><p className="grey">Replies are drafted for you. Nothing is sent until you approve it.</p></div></div>
      <div className="jobs" data-guide="today">{tiles.map(([t, n, note, icon, href]) => {
        const inside = <><Badge name={icon} tone={n ? 'rose' : 'clay'} /><span><b>{n}</b>{t}<small>{note}</small></span>{href && <Icon name="next" size={20} />}</>;
        return href ? <Link key={t} href={href}>{inside}</Link> : <div key={t}>{inside}</div>;
      })}</div>
      {said && <p className="ok" role="status">{said}</p>}
      <div className="desk">
        <div className="slab queue" data-guide="inbox">
          <h2>Inbox</h2>
          {queue.length ? <ul>{queue.map((q) => <li key={q.id}><button aria-pressed={q.id === item?.id} onClick={() => open(q.id)}><ClientMark c={who(q.clientId)} /><span><b>{who(q.clientId).contact}</b><small>{q.about}</small></span><em><i className="tag amber">{q.kind === 'Enquiry' ? 'Enquiry' : 'Access'}</i>{day(q.at)}</em></button></li>)}</ul> : <p className="grey">Nothing is waiting.</p>}
          {done.length > 0 && <><h3>Answered</h3><ul>{done.map((e) => <li key={e.id}><button aria-pressed={e.id === chosen} onClick={() => open(e.id)}><ClientMark c={who(e.clientId)} /><span><b>{who(e.clientId).contact}</b><small>{deal(e.propertyId)?.name ?? 'General question'}</small></span><em><i className="tag">Sent</i>{day(e.repliedAt!)}</em></button></li>)}</ul></>}
        </div>
        <div className="slab pane" ref={pane} data-guide="reply">
          {item && c ? <>
            <div className="sender"><ClientMark c={c} /><div><h2>{c.contact}</h2><p className="grey">{c.organisation} · {item.kind}, {day(item.at)}</p></div><Link className="text" href={tabLink('Clients', `&client=${c.id}`)}>See client</Link></div>
            {p && <DealRow p={p} c={c} />}
            {enquiry ? <>
              <blockquote>{enquiry.message}</blockquote>
              <label className="f"><span className="drafted"><Icon name="spark" size={18} />Reply drafted by Adviser Assistant. Edit it as you like.</span><textarea value={text} onChange={(e) => setEdits({ ...edits, [item.id]: e.target.value })} /></label>
              <div className="row"><button className="btn" disabled={!text.trim()} onClick={() => { s.reply(item.id, text.trim(), text.trim() !== draft.trim()); finish(`Your reply was sent to ${c.contact}.`); }}>Approve and send</button>{text !== draft && <button className="text" onClick={() => setEdits({ ...edits, [item.id]: draft })}>Use the draft again</button>}</div>
            </> : <>
              <p>{c.contact.split(' ')[0]} accepted the confidentiality agreement (NDA) and asked to see this private sale. Approving opens the full details and the memorandum to {c.organisation} only.</p>
              <div className="row"><button className="btn" onClick={() => { s.approveAccess(item.id); finish(`${c.contact} can now see ${p?.name ?? 'this sale'}.`); }}>Approve access</button></div>
            </>}
          </> : answered ? <>
            <div className="sender"><ClientMark c={who(answered.clientId)} /><div><h2>{who(answered.clientId).contact}</h2><p className="grey">{who(answered.clientId).organisation} · Enquiry, {day(answered.at)}</p></div></div>
            <blockquote>{answered.message}</blockquote>
            <div className="sent"><AdviserPhoto size={40} /><div><b>You replied on {day(answered.repliedAt!)}</b><p>{answered.reply}</p></div></div>
          </> : <div className="quiet"><Badge name="check" tone="green" /><h2>Your inbox is clear</h2><p className="grey">New enquiries and access requests will appear here.</p></div>}
        </div>
      </div>
    </>
  );
}
