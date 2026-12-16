'use client';
import { Icon } from './Icon.tsx';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { answer, draftFor, EXAMPLES, fromModel, TASKS, understand, type Context, type Intent, type Reply } from '../lib/assistant.ts';
import type { Criteria, Currency } from '../lib/types.ts';
import { EMPTY, fromQuery, link, money, priceUsd, search, toQuery, type Filters } from '../lib/search.ts';
import { useMemorandum } from './Memo.tsx';
import { useStore } from '../lib/store.tsx';
import { CriteriaDialog } from './CriteriaDialog.tsx';
import { chipsOf } from './FilterBar.tsx';
import { bg, EnquiryDialog } from './ui.tsx';

/** What to put back if the client presses Undo */
type Revert = { type: 'saved'; ids: string[]; on: boolean } | { type: 'currency'; to: Currency } | { type: 'criteria'; to: Criteria; from: Criteria };
interface Message { id: number; me?: boolean; text: string; reply?: Reply; intent?: Intent; before?: string; by?: 'rules' | 'claude'; revert?: Revert; settled?: boolean }
interface Api { open: boolean; setOpen: (o: boolean) => void; ask: (q: string) => void; messages: Message[]; busy: boolean; enquiry: { propertyId?: string } | null; closeEnquiry: () => void; undo: (m: Message) => void; settle: (m: Message, yes: boolean) => void; editing: boolean; closeEditing: () => void; retag: (m: Message, f: Filters) => void }

const Ctx = createContext<Api | null>(null);
export const useAssistant = () => { const v = useContext(Ctx); if (!v) throw new Error('useAssistant needs AssistantProvider'); return v; };

let aiOff = false; // set once the server says no AI key is configured
let nextId = 1;

/** Once the portal shows the new search, bring the results into view. */
function showResults(href: string, tries = 20) {
  if (!href.startsWith('/portal')) return;
  setTimeout(() => {
    const el = document.getElementById('results');
    if (el && window.location.pathname === '/portal') setTimeout(() => el.scrollIntoView({ block: 'start' }), 120);
    else if (tries) showResults(href, tries - 1);
  }, 120);
}

async function askClaude(text: string, c: Context): Promise<Intent | null> {
  if (aiOff) return null;
  try {
    const uniq = (l: string[]) => [...new Set(l)];
    const res = await fetch('/api/understand', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(13_000),
      // Only what is needed to read the question: no client name, criteria, prices or hidden property names
      body: JSON.stringify({ text, context: {
        countries: uniq(c.deals.map((p) => p.country)), cities: uniq(c.deals.map((p) => p.city)), types: uniq(c.deals.map((p) => p.propertyType)), properties: c.deals.map((p) => [p.id, p.name, p.city]),
        currentFilters: Object.fromEntries(toQuery(c.previous)), openProperty: c.propertyId ?? null, lastAnswer: c.lastIds, displayCurrency: c.currency,
      } }),
    });
    const data = await res.json();
    if (data.off) { aiOff = true; return null; }
    return data.intent ? fromModel(data.intent, c) : null;
  } catch { return null; }
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const s = useStore();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [enquiry, setEnquiry] = useState<{ propertyId?: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const turn = useRef(0);
  const memo = useMemorandum();

  // One client must never see another client's conversation
  useEffect(() => { turn.current++; setMessages([]); setOpen(false); setBusy(false); setEnquiry(null); setEditing(false); }, [s.user]);

  const tell = useCallback((text: string, more: Partial<Message> = {}) => setMessages((l) => [...l, { id: nextId++, text, reply: { text, ids: [], next: [] }, ...more }]), []);

  const undo = useCallback((m: Message) => {
    const r = m.revert, me = s.client;
    setMessages((l) => l.map((x) => (x.id === m.id ? { ...x, revert: undefined } : x)));
    if (!r) {
      tell('Done. I have taken you back to where you were.', { reply: { text: '', ids: [], next: [], filters: m.before?.startsWith('/portal') ? fromQuery(new URLSearchParams(m.before.split('?')[1] ?? '')) : undefined } });
      if (m.before) router.push(m.before);
      return;
    }
    if (r.type === 'criteria') {
      // The client may have edited the form since, and that newer choice wins
      if (!me || JSON.stringify(me.criteria) !== JSON.stringify(r.from)) return tell('Your criteria have changed since then, so I have left them as they are.', { reply: { text: '', ids: [], next: ['Edit my criteria'] } });
      s.saveCriteria(me.id, r.to);
    } else if (r.type === 'saved') s.setSaved(r.ids, r.on);
    else s.setCurrency(r.to);
    tell('Done. I have put it back as it was.');
    if (me) s.note('Atlas Agent', `Undid the last change for ${me.contact}.`);
  }, [s, router, tell]);

  /** The client's answer to a change that needs their say. */
  const settle = useCallback((m: Message, yes: boolean) => {
    const c = m.reply?.confirm, me = s.client;
    if (!c || !me || m.settled) return;
    setMessages((l) => l.map((x) => (x.id === m.id ? { ...x, settled: true } : x)));
    if (!yes) return tell(c.type === 'access' ? 'No problem. Nothing was sent.' : 'No problem. Your criteria have not changed.');
    if (c.type === 'access') {
      s.requestAccess(c.id);
      s.note('Atlas Agent', `${me.contact} accepted the NDA and asked for access to ${s.deals.find((p) => p.id === c.id)?.name.toLowerCase()}.`);
      tell('Your request is with Layla. You will see her answer on your dashboard.');
    } else {
      s.saveCriteria(me.id, c.next);
      s.note('Atlas Agent', `${me.contact} changed their criteria: ${c.rows.map(([k, , after]) => `${k.toLowerCase()} is now ${after}`).join('; ')}.`);
      tell('Saved. Your recommendations now use these criteria, and Layla can see them.', { reply: { text: '', ids: [], next: ['What do you recommend for me?', 'Show me my criteria'] }, revert: { type: 'criteria', to: me.criteria, from: c.next } });
    }
  }, [s, tell]);

  const ask = useCallback(async (q: string) => {
    const text = q.trim().slice(0, 400);
    const me = s.client;
    if (!text || !me || busy) return;
    const latest = messages.at(-1);
    const said = { id: nextId++, me: true, text };
    if (latest && /^\s*(undo( that| it)?|go back)\W*$/i.test(text) && (latest.revert || (latest.reply?.href && latest.before && latest.before !== latest.reply.href))) { setMessages((l) => [...l, said]); return undo(latest); }
    if (latest?.reply?.confirm && !latest.settled) {
      const no = /^\s*(no|cancel|don'?t|stop|leave it|never ?mind)\b/i.test(text), ok = /^\s*(yes|yep|ok|okay|confirm|go ahead|do it|save it|please do)\b\W*$/i.test(text);
      // A confidentiality agreement needs the button, not a typed yes
      if (ok && latest.reply.confirm.type === 'access') { setMessages((l) => [...l, said, { ...latest, id: nextId++, text: 'Please press “Accept NDA and request access” below, so it is clear what you are agreeing to.' }]); return; }
      if (no || ok) { setMessages((l) => [...l, said]); return settle(latest, ok); }
    }
    const mine = ++turn.current;
    const last = [...messages].reverse().find((m) => m.reply);
    const onPortal = path === '/portal';
    const here = new URLSearchParams(window.location.search);
    const c: Context = {
      deals: s.deals, client: me, currency: s.currency,
      previous: onPortal ? fromQuery(here) : last?.reply?.filters ?? { ...EMPTY }, previousSet: onPortal ? here.get('set') ?? undefined : last?.reply?.set,
      propertyId: /^\/property\/([^/]+)/.exec(path)?.[1], lastIds: last?.reply?.ids ?? [], shortlist: s.shortlist[me.id] ?? [], picks: s.picks.filter((k) => k.clientId === me.id).map((k) => k.propertyId), viewed: s.viewed[me.id] ?? [],
      updates: s.updates.filter((u) => u.clientId === me.id && !u.read),
      access: Object.fromEntries(s.access.filter((a) => a.clientId === me.id).map((a) => [a.propertyId, a.status])),
    };
    const before = window.location.pathname + window.location.search;
    setOpen(true);
    setBusy(true);
    setMessages((l) => [...l, said]);
    const rules = understand(text, c);
    const ai = TASKS.includes(rules.kind) ? null : await askClaude(text, c);
    if (mine !== turn.current) return; // signed out, or started again, while waiting
    const intent = ai ?? rules;
    const reply = answer(intent, c);
    const act = reply.act;
    const revert: Revert | undefined = !act ? undefined : act.type === 'currency' ? { type: 'currency', to: s.currency } : { type: 'saved', ids: act.ids, on: act.type === 'unsave' };
    if (act?.type === 'currency') s.setCurrency(act.to); else if (act) s.setSaved(act.ids, act.type === 'save');
    setMessages((l) => [...l, { id: nextId++, text: reply.text, reply, intent, before, revert, by: ai ? 'claude' : 'rules' }]);
    setBusy(false);
    const size = reply.filters ? toQuery(reply.filters).size : 0;
    if (reply.filters && size) s.saveSearch(text, toQuery(reply.filters).toString());
    const n = reply.filters && size ? search(s.deals, reply.filters).length : undefined;
    const did = act ? (act.type === 'currency' ? `Changed prices to ${act.to}` : `${act.type === 'save' ? 'Saved' : 'Removed'} ${act.ids.length === 1 ? '1 property' : `${act.ids.length} properties`}`) : reply.confirm ? 'Waiting for them to confirm' : reply.editCriteria ? 'Opened the criteria form' : reply.enquire ? 'Prepared an enquiry for them to check' : reply.download ? 'Downloaded the memorandum' : reply.href?.startsWith('/compare') ? 'Opened a comparison' : n != null ? `Found ${n} ${n === 1 ? 'property' : 'properties'}` : reply.href ? 'Opened the page' : 'Answered in the chat';
    s.note('Atlas Agent', `${me.contact} asked: “${text}”. ${did}.`);
    if (reply.enquire) setEnquiry(reply.enquire);
    if (reply.editCriteria) setEditing(true);
    if (reply.download) memo.download(reply.download);
    if (reply.href) { if (reply.href !== before) router.push(reply.href); showResults(reply.href); }
  }, [s, messages, busy, path, router, undo, settle, memo]);

  /** Removing a tag runs the same request again without it. */
  const retag = useCallback((m: Message, filters: Filters) => {
    if (!m.intent || !s.client) return;
    const c: Context = { deals: s.deals, client: s.client, currency: s.currency, previous: { ...EMPTY }, lastIds: [], shortlist: s.shortlist[s.client.id] ?? [], picks: s.picks.filter((k) => k.clientId === s.client!.id).map((k) => k.propertyId), viewed: s.viewed[s.client.id] ?? [], updates: [] };
    const intent: Intent = { ...m.intent, kind: 'search', filters, limit: undefined, unknownPlace: undefined };
    const reply = answer(intent, c);
    setMessages((l) => l.map((x) => (x.id === m.id ? { ...x, intent, reply, text: reply.text } : x)));
    router.push(reply.href ?? link(filters));
  }, [s, router]);

  const value = useMemo(() => ({ open, setOpen, ask, messages, busy, enquiry, closeEnquiry: () => setEnquiry(null), undo, settle, editing, closeEditing: () => setEditing(false), retag }), [open, ask, messages, busy, enquiry, undo, settle, editing, retag]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function Ask({ label }: { label: string }) {
  const a = useAssistant();
  const [q, setQ] = useState('');
  return (
    <form className="ask" onSubmit={(e) => { e.preventDefault(); if (q.trim() && !a.busy) { a.ask(q); setQ(''); } }}>
      <input aria-label={label} placeholder={label} maxLength={400} autoFocus value={q} onChange={(e) => setQ(e.target.value)} />
      <button className="btn" aria-label="Ask" disabled={a.busy || !q.trim()}><Icon name="arrow" size={20} /></button>
    </form>
  );
}

/** Opens Atlas Agent from the bottom of each page. On a wide dashboard, AgentBar takes its place. */
function AgentButton() {
  const a = useAssistant();
  return <button className="agentbtn noprint" data-guide="assistant" aria-expanded={a.open} onClick={() => a.setOpen(true)}><i><Icon name="spark" size={24} /></i><span><b>Atlas Agent</b><small>AI assistant</small></span></button>;
}

let quiet = false; // the keyboard is put back in the bar after the chat closes, without opening the suggestions

/** The search bar on a wide dashboard. Pressing it shows a ready first reply and questions to try; the answer opens in the chat. */
export function AgentBar({ hello, tries }: { hello: string; tries: string[] }) {
  const a = useAssistant();
  const [q, setQ] = useState('');
  const [on, setOn] = useState(false);
  const send = (text: string) => { if (!text.trim() || a.busy) return; setQ(''); setOn(false); a.setOpen(true); a.ask(text); };
  return (
    <div className={`agentbar noprint ${a.open ? 'away' : ''}`} data-guide="assistant" onFocus={() => { if (!quiet) setOn(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOn(false); }} onKeyDown={(e) => { if (e.key === 'Escape') setOn(false); }}>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(q); }}>
        <i><Icon name="spark" size={20} /></i>
        <input aria-label="Ask Atlas Agent, an AI assistant" placeholder={`Ask Atlas, our AI assistant: “${tries[0]}”`} maxLength={400} value={q} onClick={() => setOn(true)} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" aria-label="Ask" disabled={a.busy || !q.trim()}><Icon name="arrow" size={20} /></button>
      </form>
      {/* Keeps the bar focused while a suggestion is pressed, so the list does not close first */}
      {on && !q && <div className="agentpre" onMouseDown={(e) => e.preventDefault()}><p><b>Atlas Agent</b> <span className="grey"></span></p><p>{hello}</p><div className="stack">{tries.map((t) => <button key={t} type="button" className="try" onClick={() => send(t)}>{t}</button>)}</div></div>}
    </div>
  );
}

/** The chat itself, and the floating button that opens it. */
export function AssistantPanel() {
  const a = useAssistant();
  const s = useStore();
  const router = useRouter();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (a.messages.length) end.current?.scrollTo({ top: end.current.scrollHeight }); }, [a.messages, a.busy, a.open]);
  const about = a.enquiry?.propertyId ? s.deals.find((p) => p.id === a.enquiry!.propertyId) : undefined;
  const lastId = a.messages.at(-1)?.id;
  // Closing the chat puts the keyboard back on the button that opened it
  const used = useRef(false);
  useEffect(() => {
    if (!a.open) {
      if (used.current) { quiet = true; [...document.querySelectorAll<HTMLElement>('.agentbtn, .agentbar input')].find((e) => e.getClientRects().length > 0)?.focus(); quiet = false; }
      return;
    }
    used.current = true;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) a.setOpen(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [a.open, a.setOpen]);
  const small = () => { if (window.innerWidth < 1180) a.setOpen(false); };
  return (
    <>
      {!a.open && <AgentButton />}
      {a.open && (
        <aside className="chat" aria-label="Atlas Agent, an AI chat">
          <header className="dark"><i><Icon name="spark" size={24} /></i><div><b>Atlas Agent</b><small>An AI agent, not a person</small></div><button className="close" aria-label="Close the chat" onClick={() => a.setOpen(false)}>×</button></header>
          <div className="talk" ref={end} role="log" aria-live="polite">
            {!a.messages.length && <div className="stack"><p>Hello {s.client?.contact.split(' ')[0]}. I am Atlas, an AI agent. I can find and compare properties, open pages and change your settings. I ask before anything important.</p>{[...EXAMPLES.slice(0, 2), 'Open my documents', 'Raise my budget to $200m'].map((x) => <button key={x} className="try" onClick={() => a.ask(x)}>{x}</button>)}</div>}
            {a.messages.map((m) => {
              if (m.me) return <p key={m.id} className="q">{m.text}</p>;
              const r = m.reply;
              const tags = r?.filters && !r.enquire ? chipsOf(r.filters, s.deals) : [];
              return (
                <div key={m.id} className="a">
                  <p style={{ whiteSpace: 'pre-line' }}>{m.text}</p>
                  {tags.length > 0 && <div className="chips" role="group" aria-label="What I understood. Press one to remove it.">{tags.map(([t, next]) => <button key={t} className="chip" aria-label={`Remove ${t}`} disabled={m.id !== lastId} onClick={() => a.retag(m, next)}>{t}{m.id === lastId && <span aria-hidden="true">×</span>}</button>)}</div>}
                  {r && r.ids.length > 0 && <ul className="found">{r.ids.map((id) => s.deals.find((p) => p.id === id)).filter((p) => !!p).map((p) => (
                    <li key={p.id}><button onClick={() => { router.push(`/property/${p.id}`); small(); }}><i style={bg(p.images[0], 160)} aria-hidden="true" /><span><b>{p.name}</b><small>{p.city} · {money(priceUsd(p), s.currency)} · {p.tenure}</small></span><em>{p.netYieldPct.toFixed(1)}%</em></button></li>
                  ))}</ul>}
                  {r?.confirm?.type === 'criteria' && <table className="diff"><thead><tr><th>Criteria</th><th>Now</th><th>New</th></tr></thead><tbody>{r.confirm.rows.map(([k, x, y]) => <tr key={k}><th scope="row">{k}</th><td>{x}</td><td><b>{y}</b></td></tr>)}</tbody></table>}
                  {r?.confirm && !m.settled && m.id === lastId && <div className="stack" style={{ gap: 8 }}><div className="row"><button className="btn" onClick={() => a.settle(m, true)}>{r.confirm.type === 'access' ? 'Accept NDA and request access' : 'Save this change'}</button><button className="btn plain" onClick={() => a.settle(m, false)}>Cancel</button></div>{r.confirm.type === 'access' && <p className="tiny grey">Preview: this stands in for signing a real agreement.</p>}</div>}
                  {m.id === lastId && (r?.href || m.revert) && <div className="row acts">{r?.href && <button className="text onlysmall" onClick={() => a.setOpen(false)}>See the page</button>}{(m.revert || (m.before && m.before !== r?.href)) && <button className="text" onClick={() => a.undo(m)}>Undo</button>}</div>}
                  {m.id === lastId && !!r?.next.length && <div className="row nexts">{r.next.map((n) => <button key={n} className="try" onClick={() => a.ask(n)}>{n}</button>)}</div>}
                </div>
              );
            })}
            {a.busy && <p className="grey" role="status">Reading your question…</p>}
          </div>
          <footer><Ask label="Ask Atlas a question" /><p className="tiny grey">Figures come from the property records. {{ claude: 'Claude, an AI model, read your question.', rules: 'Built-in rules read your question.', none: 'Claude, an AI model, or built-in rules read your questions.' }[[...a.messages].reverse().find((m) => m.by)?.by ?? 'none']} Your adviser can see your searches.</p></footer>
        </aside>
      )}
      {a.editing && s.client && <CriteriaDialog c={s.client} onClose={a.closeEditing} />}
      {a.enquiry && s.client && <EnquiryDialog property={about} draft={about && draftFor(s.client, about)} onClose={a.closeEnquiry} />}
    </>
  );
}
