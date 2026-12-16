'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { briefing, interest, suitable } from '../../lib/brief.ts';
import { useStore } from '../../lib/store.tsx';
import { Badge } from '../Icon.tsx';
import { ClientMark } from '../ui.tsx';
import { People, tabLink, useWaiting } from './parts.tsx';

export function WhatsApp() {
  const s = useStore();
  const router = useRouter();
  const asked = useSearchParams().get('client');
  const c = s.clients.find((x) => x.id === asked) ?? s.clients[0];
  const waiting = useWaiting();
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([]);
  const first = c.contact.split(' ')[0];
  const mine = s.suggestions.filter((x) => x.clientId === c.id);
  const ask = (q: string, a: string) => setChat((m) => [...m, { me: true, text: q }, { me: false, text: a }]);
  return (
    <>
      <div className="deskhead"><div><h1>WhatsApp agents</h1><p className="grey">A simulation of a future feature. It is not connected to WhatsApp, and no messages are sent.</p></div></div>
      <div className="desk">
        <div className="slab"><h2>Clients</h2><People value={c.id} count={(id) => waiting(id).changes} onPick={(id) => { setChat([]); router.push(tabLink('WhatsApp', `&client=${id}`), { scroll: false }); }} /></div>
        <div className="stack" style={{ gap: 16 }}>
          {mine.map((g) => <section key={g.id} className="slab change"><Badge name="sliders" tone={g.status === 'waiting' ? 'rose' : 'clay'} /><div><h2>{g.status === 'waiting' ? `Change ${first}’s criteria?` : `${first}’s criteria`}</h2><p>{g.change}</p>{g.status !== 'waiting' && <p className={g.status === 'confirmed' ? 'ok' : 'watch'} role="status">{g.status === 'confirmed' ? 'Confirmed. The criteria and recommendations are updated.' : 'Not changed.'}</p>}</div>{g.status === 'waiting' && <div className="row"><button className="btn" onClick={() => s.decideSuggestion(g.id, true)}>Confirm change</button><button className="btn plain" onClick={() => s.decideSuggestion(g.id, false)}>Do not change</button></div>}</section>)}
          <div className="phones">
            <div className="phone" data-guide="whatsapp"><header><ClientMark c={c} /><span>{c.contact}<small>Messages from the client</small></span></header><div className="msgs">{mine.length ? mine.map((g) => <div key={g.id} style={{ display: 'contents' }}><p className="msg">{g.quote}</p><p className="msg me">Thank you, {first}. I have passed this to Layla to confirm.</p></div>) : <p className="none">No messages from {first} yet.</p>}</div></div>
            <div className="phone" data-guide="briefing"><header><Badge name="spark" /><span>Client assistant<small>An AI agent that briefs you</small></span></header>
              <div className="msgs" aria-live="polite">{!chat.length && <p className="msg">Hello Layla. What do you need to know about {first}?</p>}{chat.map((m, i) => <p key={i} className={`msg ${m.me ? 'me' : ''}`}>{m.text}</p>)}</div>
              <div className="asks">
                <button onClick={() => ask(`I am about to call ${first}. Brief me.`, briefing(c, s))}>Brief me on {first}</button>
                <button onClick={() => ask(`What is ${first} interested in?`, interest(c, s))}>Recent interest</button>
                <button onClick={() => ask(`What can I offer ${first}?`, suitable(c, s))}>What can I offer?</button>
              </div></div>
          </div>
        </div>
      </div>
    </>
  );
}
