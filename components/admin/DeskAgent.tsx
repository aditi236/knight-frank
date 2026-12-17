'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ask, fromModel, HELLO, MAIN, requestFor, type DeskFacts, type DeskIntent, type DeskReply, type Helper, type Item } from '../../lib/desk.ts';
import { fit } from '../../lib/search.ts';
import { useStore } from '../../lib/store.tsx';
import { useAssistant } from '../Assistant.tsx';
import { Icon, type IconName } from '../Icon.tsx';
import { AskBox } from '../Voice.tsx';
import { MatchDialog, tabLink } from './parts.tsx';

export const AGENT_ICON: Record<Helper, IconName> = { 'Deal Scout': 'star', 'Adviser Assistant': 'chat', 'WhatsApp agent': 'sliders' };
interface Line { id: number; me?: boolean; text: string; reply?: DeskReply; settled?: boolean; by?: 'claude' | 'rules' }
let nextId = 1;
let aiOff = false; // set once the server says no AI key is configured

/** Claude reads the request. It sees client and property names and the last few lines of this chat, never prices, criteria or WhatsApp messages. */
async function askClaude(text: string, f: DeskFacts, about: DeskReply['about'] | undefined, question: string | undefined, conversation: string[]): Promise<DeskIntent | undefined> {
  if (aiOff) return undefined;
  try {
    const res = await fetch('/api/desk', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(13_000),
      body: JSON.stringify({ text, context: {
        clients: f.clients.map((c) => [c.id, c.contact, c.organisation]), properties: f.properties.filter((p) => p.status !== 'archived').map((p) => [p.id, p.name, p.city, p.status]),
        recentClient: about?.client ?? null, recentProperty: about?.property ?? null, beaconJustAsked: question ?? null, conversation,
      } }),
    });
    const data = await res.json();
    if (data.off) { aiOff = true; return undefined; }
    return data.intent ? fromModel(data.intent, f) : undefined;
  } catch { return undefined; }
}

/** The adviser's main agent. It shows which smaller agent did each part, and the adviser presses the button for anything a client would see. */
export function DeskAgent() {
  const s = useStore();
  const { open, setOpen } = useAssistant(); // shares the open state, so the help guide and the chat never overlap
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  const [offer, setOffer] = useState<{ client: string; property: string }>();
  const [busy, setBusy] = useState(false);
  const turn = useRef(0); // a reset while Claude is reading drops the late answer
  useEffect(() => { turn.current++; setLines([]); setOpen(false); setOffer(undefined); setBusy(false); }, [s.resets]);
  const end = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), used = useRef(false);
  // A long answer is read from its start, so the last question goes to the top
  useEffect(() => {
    const box = end.current, mine = box?.querySelectorAll<HTMLElement>('.q'), q = mine?.[mine.length - 1];
    if (box && q) box.scrollTo({ top: lines.at(-1)?.reply ? box.scrollTop + q.getBoundingClientRect().top - box.getBoundingClientRect().top - 12 : box.scrollHeight });
  }, [lines, open]);
  useEffect(() => {
    if (!open) { if (used.current) button.current?.focus(); return; }
    used.current = true;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setOpen(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [open, setOpen]);

  const tell = (text: string, reply?: DeskReply) => setLines((l) => [...l, { id: nextId++, text, reply }]);
  const go = (href: string) => { router.push(href); if (window.innerWidth < 1180) setOpen(false); };
  const send = async (text: string) => {
    const words = text.trim();
    if (!words || busy) return;
    const now = lines.at(-1);
    // A spoken or typed yes or no answers the question about publishing
    if (now?.reply?.publish && !now.settled) {
      const yes = /^\s*(yes|yep|yeah|ok|okay|confirm|go ahead|do it|publish( it)?)( please)?\W*$/i.test(words), no = /^\s*(no|cancel|don'?t|stop|never ?mind)\b/i.test(words);
      if (yes || no) { setLines((l) => [...l, { id: nextId++, me: true, text: words }]); return publish(now, yes); }
    }
    const last = [...lines].reverse().find((m) => m.reply)?.reply?.about;
    const waiting = now?.reply?.waiting && !now.settled ? now : undefined;
    setLines((l) => [...l.map((m) => ({ ...m, settled: true })), { id: nextId++, me: true, text: words }]);
    setBusy(true);
    const mine = turn.current;
    // Claude names the job, and the rules do it. If Claude is off or unsure, the rules read the words themselves
    // The last few lines, with the names Beacon listed, so "her" or "that one" can be understood
    const conversation = lines.slice(-4).map((m) => (m.me ? `Adviser: ${m.text}` : `Beacon: ${m.text}${m.reply?.parts.length ? ` Listed: ${m.reply.parts.flatMap((x) => x.items.map((i) => i.title)).join(', ')}` : ''}`));
    const read = await askClaude(words, s, last, waiting?.text, conversation);
    if (mine !== turn.current) return;
    const request = read && requestFor(read, s);
    const r = request ? ask(request, s, last) : ask(words, s, last, waiting?.reply?.waiting);
    setBusy(false);
    setLines((l) => [...l, { id: nextId++, text: r.text, reply: r, by: request ? 'claude' : 'rules' }]);
    if (r.draft) setOffer(r.draft);
    else if (r.go && r.tab) go(tabLink(r.tab));
  };
  const publish = (line: Line, yes: boolean) => {
    const p = s.properties.find((x) => x.id === line.reply!.publish);
    setLines((l) => l.map((m) => (m.id === line.id ? { ...m, settled: true } : m)));
    if (!yes || !p || p.status !== 'draft') return tell('No problem. Nothing was published.');
    const after = { ...p, status: 'live' }, told = s.clients.filter((c) => fit(after, c.criteria).full).map((c) => c.contact);
    s.saveProperties([after]);
    tell(`${p.name} is live. ${told.length ? `Deal Scout alerted ${told.join(', ')}.` : 'It is not a full match for any client, so nobody was alerted.'}`);
  };
  const act = (i: Item) => (i.offer ? setOffer(i.offer) : i.ask ? send(i.ask) : i.tab && go(tabLink(i.tab, i.more)));
  const end_ = lines.at(-1), lastId = end_?.id, asks = !!end_?.reply && !end_.settled && !!(end_.reply.waiting || end_.reply.publish);
  return (
    <>
      {!open && <button ref={button} className="agentbtn noprint" data-guide="main-agent" aria-expanded={false} onClick={() => setOpen(true)}><i><Icon name="spark" size={24} /></i><span><b>{MAIN}</b><small>Runs your other agents</small></span></button>}
      {open && (
        <aside className="chat" aria-label={`${MAIN}, an automated assistant`}>
          <header className="dark"><i><Icon name="spark" size={24} /></i><div><b>{MAIN}</b><small>Runs your other agents</small></div><button className="close" aria-label="Close the chat" onClick={() => setOpen(false)}>×</button></header>
          <div className="talk" ref={end} role="log" aria-live="polite">
            {!lines.length && <div className="stack"><p>Hello Layla. Tell me what you need, and I will pass it to the right agent.</p>
              <ul className="crew">{(Object.keys(AGENT_ICON) as Helper[]).map((a) => <li key={a}><Icon name={AGENT_ICON[a]} size={22} />{a}</li>)}</ul>
              {HELLO.map((x) => <button key={x} className="try" onClick={() => send(x)}>{x}</button>)}</div>}
            {lines.map((m) => {
              if (m.me) return <p key={m.id} className="q">{m.text}</p>;
              const r = m.reply;
              return (
                <div key={m.id} className="a">
                  <p>{m.text}</p>
                  {r?.parts.map((p) => <section key={p.agent} className="part"><header><Icon name={AGENT_ICON[p.agent]} size={20} /><span><b>{p.agent}</b><small>{p.did}</small></span></header>
                    {p.items.length > 0 && <ul>{p.items.map((i, n) => <li key={n}><span>{i.title}{i.note && <small>{i.note}</small>}</span>{i.button && <button className="text" onClick={() => act(i)}>{i.button}<span className="hide">: {i.title}</span></button>}</li>)}</ul>}</section>)}
                  {r?.publish && !m.settled && <div className="row"><button className="btn" onClick={() => publish(m, true)}>Publish</button><button className="btn plain" onClick={() => publish(m, false)}>Cancel</button></div>}
                  {m.id === lastId && r && (r.next.length > 0 || r.tab) && <div className="row nexts">{r.tab && !r.go && <button className="try" onClick={() => go(tabLink(r.tab!, r.tab === 'Clients' && r.about.client ? `&client=${r.about.client}` : ''))}>Open {r.tab}</button>}{r.next.map((n) => <button key={n} className="try" onClick={() => send(n)}>{n}</button>)}</div>}
                </div>
              );
            })}
            {busy && <p className="grey" role="status">Reading your request…</p>}
          </div>
          <footer><AskBox name={MAIN} placeholder="Name a client or property" busy={busy} again={asks ? lastId : undefined} onAsk={send} /><p className="tiny grey">{{ claude: 'Claude, an AI model, read your request.', rules: 'Built-in rules read your request.', none: 'Claude, an AI model, or built-in rules read your requests.' }[[...lines].reverse().find((m) => m.by)?.by ?? 'none']} The agents use portal records only. You approve anything a client receives.</p></footer>
        </aside>
      )}
      {offer && <MatchDialog key={`${offer.client}${offer.property}`} c={s.clients.find((c) => c.id === offer.client)!} property={offer.property} onClose={() => setOffer(undefined)} onSent={(t) => tell(t)} />}
    </>
  );
}
