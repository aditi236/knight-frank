'use client';
/**
 * All prototype data lives in this browser (localStorage), so one person can demo both sides:
 * what an adviser publishes or approves appears for the client straight away.
 * This is demo sign-in, not security. A real build would keep confidential data on the server.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as seed from '../data/clients.ts';
import seedProperties from '../data/properties.json';
import { fit, money, priceUsd } from './search.ts';
import type { Access, Client, Criteria, Currency, Doc, Enquiry, LogEntry, Pick, Property, Search, Update, WaMessage } from './types.ts';
import { withPatch } from './whatsapp.ts';

const KEY = 'kf-portal-v1';
export const today = () => new Date().toLocaleDateString('en-CA');
const uid = () => Math.random().toString(36).slice(2, 9);

interface State {
  user: string | null; // a client id, or 'staff'
  currency: Currency;
  properties: Property[];
  criteria: Record<string, Criteria>;
  shortlist: Record<string, string[]>;
  viewed: Record<string, string[]>;
  updates: Update[];
  docs: Doc[];
  picks: Pick[];
  enquiries: Enquiry[];
  access: Access[];
  whatsapp: WaMessage[];
  searches: Record<string, Search[]>;
  log: LogEntry[];
  guideSeen: string[]; // who has seen the help guide open by itself
}

const start = (): State => ({
  user: null, currency: 'USD', properties: seedProperties as Property[],
  criteria: Object.fromEntries(seed.CLIENTS.map((c) => [c.id, c.criteria])),
  shortlist: seed.SHORTLISTS, viewed: seed.VIEWED, updates: seed.UPDATES, docs: seed.DOCS, picks: seed.PICKS,
  enquiries: [], access: [], whatsapp: seed.WHATSAPP, searches: {}, log: [], guideSeen: [],
});

const entry = (agent: string, text: string): LogEntry => ({ id: uid(), at: new Date().toISOString(), agent, text });
const nameOf = (id: string) => seed.CLIENTS.find((c) => c.id === id)?.contact ?? 'A client';
const keep = (log: LogEntry[]) => log.slice(0, 60);

/** Reads a saved copy. Earlier versions recorded what clients asked the assistant, under more than one name, so those lines are dropped. */
const load = (raw: string): State => {
  const old: State = { ...start(), ...JSON.parse(raw) };
  return { ...old, log: old.log.filter((x) => !/ asked: “|^Undid /.test(x.text)) };
};

/** Hides what identifies a confidential deal until Knight Frank approves access. */
export function mask(p: Property, approved: boolean): Property {
  if (!p.confidential || approved) return p;
  const kind = p.propertyType.toLowerCase();
  return { ...p, name: `Confidential ${kind}`, summary: `A ${kind} in ${p.city}. Details are shared once access is approved.`, highlight: `Private sale of a ${kind}`, watchPoint: 'Shared once access is approved', images: p.images.slice(1), imFile: undefined };
}

function useStoreValue() {
  const [s, set] = useState<State>(start);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const received = useRef(false); // the last change came from another tab, so it must not be saved back over newer data
  const [resets, setResets] = useState(0); // goes up with each reset, so the open chats clear too

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        // Each tab keeps its own sign-in, so a client and the adviser can be open side by side
        const mine = sessionStorage.getItem(`${KEY}-user`), saved = load(raw);
        set(mine === null ? saved : { ...saved, user: mine || null });
      }
    } catch { /* start fresh if the saved copy cannot be read */ }
    setReady(true);
    const sync = (e: StorageEvent) => { if (e.key === KEY && e.newValue) { const next = load(e.newValue); received.current = true; set((now) => ({ ...next, user: now.user })); } };
    addEventListener('storage', sync);
    return () => removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(`${KEY}-user`, s.user ?? ''); } catch { /* the sign-in is then shared */ }
    if (received.current) { received.current = false; return; }
    try { localStorage.setItem(KEY, JSON.stringify(s)); setSaveError(false); } catch { setSaveError(true); }
  }, [s, ready]);

  const patch = useCallback((fn: (s: State) => Partial<State>) => set((now) => ({ ...now, ...fn(now) })), []);

  const client: Client | null = useMemo(() => {
    const c = seed.CLIENTS.find((x) => x.id === s.user);
    return c ? { ...c, criteria: s.criteria[c.id] } : null;
  }, [s.user, s.criteria]);
  const clients = useMemo(() => seed.CLIENTS.map((c) => ({ ...c, criteria: s.criteria[c.id] })), [s.criteria]);

  /** Live deals as this client is allowed to see them. */
  const deals = useMemo(() => s.properties.filter((p) => p.status === 'live')
    .map((p) => mask(p, s.user === 'staff' || s.access.some((a) => a.clientId === s.user && a.propertyId === p.id && a.status === 'approved'))), [s.properties, s.access, s.user]);

  const actions = useMemo(() => ({
    signIn: (user: string) => patch(() => ({ user })),
    signOut: () => patch(() => ({ user: null })),
    reset: () => { set((now) => ({ ...start(), user: now.user })); setResets((n) => n + 1); },
    sawGuide: () => patch((n) => ({ guideSeen: [...new Set([...n.guideSeen, n.user!])] })),
    setCurrency: (currency: Currency) => patch(() => ({ currency })),

    /* client side */
    toggleSaved: (id: string) => patch((n) => {
      const mine = n.shortlist[n.user!] ?? [];
      return { shortlist: { ...n.shortlist, [n.user!]: mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id] } };
    }),
    setSaved: (ids: string[], on: boolean) => patch((n) => {
      const rest = (n.shortlist[n.user!] ?? []).filter((x) => !ids.includes(x));
      return { shortlist: { ...n.shortlist, [n.user!]: on ? [...rest, ...ids] : rest } };
    }),
    markViewed: (id: string) => patch((n) => {
      if (!n.user || n.user === 'staff') return {};
      const mine = n.viewed[n.user] ?? [];
      const docs = n.docs.map((d) => (d.clientId === n.user && d.propertyId === id && d.kind === 'NDA brief' && d.status === 'New' ? { ...d, status: 'Opened' } : d));
      return { viewed: { ...n.viewed, [n.user]: [id, ...mine.filter((x) => x !== id)].slice(0, 12) }, docs };
    }),
    markRead: (ids: string[]) => patch((n) => ({ updates: n.updates.map((u) => (ids.includes(u.id) ? { ...u, read: true } : u)) })),
    saveCriteria: (clientId: string, c: Criteria) => patch((n) => ({ criteria: { ...n.criteria, [clientId]: c } })),
    enquire: (e: { topic: string; message: string; propertyId?: string }) => patch((n) => ({ enquiries: [{ ...e, id: uid(), clientId: n.user!, at: today() }, ...n.enquiries] })),
    requestAccess: (propertyId: string) => patch((n) => (n.access.some((a) => a.clientId === n.user && a.propertyId === propertyId) ? {} : {
      access: [{ id: uid(), clientId: n.user!, propertyId, at: today(), status: 'requested' }, ...n.access],
    })),
    openMemo: (p: Property) => patch((n) => {
      if (!n.user || n.user === 'staff') return {};
      const old = n.docs.find((d) => d.clientId === n.user && d.propertyId === p.id && d.kind === 'Memorandum');
      return { docs: old ? n.docs.map((d) => (d === old ? { ...d, status: 'Opened' } : d)) : [{ id: uid(), clientId: n.user, name: `Investment memorandum: ${p.name}`, kind: 'Memorandum', status: 'Opened', at: today(), propertyId: p.id }, ...n.docs] };
    }),

    /** Recent searches help choose the client's own recommendations. The adviser never sees them, or what was asked in the chat. */
    saveSearch: (text: string, query: string) => patch((n) => {
      if (!n.user || n.user === 'staff' || !query) return {};
      const old = n.searches[n.user] ?? [];
      // Keep the client's own words if the same search was already asked for
      if (old[0]?.query === query) return {};
      return { searches: { ...n.searches, [n.user]: [{ text, query, at: today() }, ...old.filter((x) => x.query !== query)].slice(0, 8) } };
    }),
    note: (agent: string, text: string) => patch((n) => ({ log: keep([entry(agent, text), ...n.log]) })),

    /* Knight Frank side */
    /** Saves deals, then Deal Scout tells each client whose criteria a new or changed deal now meets. */
    saveProperties: (incoming: Property[]) => patch((n) => {
      const updates = [...n.updates];
      const log = [...n.log];
      for (const p of incoming) {
        const old = n.properties.find((x) => x.id === p.id);
        if (p.status !== 'live') continue;
        const told: string[] = [];
        for (const base of seed.CLIENTS) {
          const c = n.criteria[base.id];
          const was = !!old && old.status === 'live' && fit(old, c).full;
          if (was || !fit(p, c).full) continue;
          const name = mask(p, n.access.some((a) => a.clientId === base.id && a.propertyId === p.id && a.status === 'approved')).name;
          const changed = old?.status === 'live';
          told.push(base.contact);
          updates.unshift({
            id: uid(), clientId: base.id, label: changed ? 'Deal changed' : 'New match', title: `${name} in ${p.city} ${changed ? 'now meets' : 'meets'} all five of your criteria`,
            body: `${p.tenure} at a ${p.netYieldPct.toFixed(1)}% yield, asking ${money(priceUsd(p), n.currency)}.${p.confidential || !p.watchPoint ? '' : ` Worth checking: ${p.watchPoint.toLowerCase()}.`}`,
            button: 'View property', href: `/property/${p.id}`, propertyId: p.id, section: 'recommended', at: today(),
          });
        }
        log.unshift(entry('Deal Scout', `Checked ${p.name} against ${seed.CLIENTS.length} clients. ${told.length ? `Alerted ${told.join(', ')}.` : 'No new full match, so nobody was alerted.'}`));
      }
      const ids = new Set(incoming.map((p) => p.id));
      return { updates, log: keep(log), properties: [...incoming.filter((p) => !n.properties.some((x) => x.id === p.id)), ...n.properties.map((p) => (ids.has(p.id) ? incoming.find((x) => x.id === p.id)! : p))] };
    }),
    reply: (id: string, text: string, edited: boolean) => patch((n) => {
      const e = n.enquiries.find((x) => x.id === id)!;
      return {
        log: keep([entry('Adviser Assistant', `Drafted a reply to ${nameOf(e.clientId)}. Layla ${edited ? 'edited it and' : 'approved it and'} sent it.`), ...n.log]),
        enquiries: n.enquiries.map((x) => (x.id === id ? { ...x, reply: text, repliedAt: today() } : x)),
        updates: [{ id: uid(), clientId: e.clientId, label: 'Reply from your adviser', title: `Layla replied about ${e.topic}`, body: text.length > 130 ? `${text.slice(0, 130).trim()}…` : text, button: 'Read the reply', href: '/dashboard?open=activity', section: 'activity', at: today() }, ...n.updates],
      };
    }),
    approveAccess: (id: string) => patch((n) => {
      const a = n.access.find((x) => x.id === id)!;
      const p = n.properties.find((x) => x.id === a.propertyId)!;
      return {
        access: n.access.map((x) => (x.id === id ? { ...x, status: 'approved' as const } : x)),
        docs: [{ id: uid(), clientId: a.clientId, name: `NDA: ${p.name}`, kind: 'NDA', status: 'Accepted', at: today(), propertyId: p.id }, ...n.docs],
        updates: [{ id: uid(), clientId: a.clientId, label: 'Access approved', title: `You can now see ${p.name} in ${p.city}`, body: 'Full details and the memorandum are open to you.', button: 'View property', href: `/property/${p.id}`, propertyId: p.id, section: 'documents', at: today() }, ...n.updates],
      };
    }),
    /* WhatsApp agent. Staff only, so none of these may add a client update. */
    addFromWhatsApp: (id: string) => patch((n) => {
      const m = n.whatsapp.find((x) => x.id === id);
      if (!m || m.added) return {};
      const k = m.details.length;
      return {
        whatsapp: n.whatsapp.map((x) => (x === m ? { ...x, added: true } : x)),
        log: keep([entry('WhatsApp agent', m.clientId ? `Read a message from Layla and added ${k} ${k === 1 ? 'detail' : 'details'} to ${nameOf(m.clientId)}’s record.` : 'Read a message from Layla. It had no client information, so nothing was added.'), ...n.log]),
      };
    }),
    /** Use a detail in the client's criteria, keep it as a note, or remove it. */
    decideDetail: (id: string, what: 'used' | 'note' | 'removed') => patch((n) => {
      const m = n.whatsapp.find((x) => x.details.some((d) => d.id === id))!, d = m.details.find((x) => x.id === id)!, who = m.clientId!;
      return {
        whatsapp: n.whatsapp.map((x) => (x === m ? { ...x, details: x.details.map((y) => (y === d ? { ...y, ...(what === 'removed' ? { removed: true } : { decided: what }) } : y)) } : x)),
        ...(what === 'used' && d.patch && { criteria: { ...n.criteria, [who]: withPatch(n.criteria[who], d.patch) } }),
        ...(what !== 'note' && { log: keep([entry('WhatsApp agent', `${what === 'used' ? 'Layla updated the criteria of' : 'Layla removed a detail from'} ${nameOf(who)}: ${d.text}.`), ...n.log]) }),
      };
    }),
    addPick: (pick: Omit<Pick, 'at'>, edited: boolean) => patch((n) => {
      const p = n.properties.find((x) => x.id === pick.propertyId)!;
      const name = mask(p, n.access.some((a) => a.clientId === pick.clientId && a.propertyId === p.id && a.status === 'approved')).name;
      return {
        log: keep([entry('Adviser Assistant', `Drafted a broker match for ${nameOf(pick.clientId)}: ${p.name}. Layla ${edited ? 'edited it and' : 'approved it and'} sent it.`), ...n.log]),
        picks: [{ ...pick, at: today() }, ...n.picks.filter((x) => !(x.clientId === pick.clientId && x.propertyId === pick.propertyId))],
        updates: [{ id: uid(), clientId: pick.clientId, label: 'Broker match', title: `Layla picked ${name} in ${p.city} for you`, body: pick.note, button: 'View property', href: `/property/${p.id}`, propertyId: p.id, section: 'recommended' as const, at: today() }, ...n.updates],
      };
    }),
  }), [patch]);

  /** The deals one client sees, with confidential names hidden unless approved. For text an adviser sends them. */
  const dealsFor = useCallback((clientId: string) => s.properties.filter((p) => p.status === 'live').map((p) => mask(p, s.access.some((a) => a.clientId === clientId && a.propertyId === p.id && a.status === 'approved'))), [s.properties, s.access]);

  return { ...s, ...actions, dealsFor, ready, saveError, resets, client, clients, deals };
}

type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useStoreValue()}>{children}</Ctx.Provider>;
}
export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore needs StoreProvider');
  return v;
}
