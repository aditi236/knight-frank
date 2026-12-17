/**
 * Beacon Agent, the adviser's main agent. It reads a request, decides which smaller agents are needed,
 * and puts their answers together. It follows fixed rules and uses only the portal's records.
 * It never sends anything to a client: the adviser presses the button.
 */
import { matchesFor, missText, nearFor } from './brief.ts';
import { fit, money, priceUsd } from './search.ts';
import { called, complete, soundsLike } from './speech.ts';
import type { Access, Client, Currency, Enquiry, Pick, Property, WaMessage } from './types.ts';
import { detailsFor, toReview } from './whatsapp.ts';
import { howFor, STAFF_HOW } from './howto.ts';

export const MAIN = 'Beacon Agent';
export type Helper = 'Deal Scout' | 'Adviser Assistant' | 'WhatsApp agent';
export type TabName = 'Inbox' | 'Clients' | 'Properties' | 'WhatsApp' | 'Agent activity';
export interface DeskFacts { clients: Client[]; properties: Property[]; whatsapp: WaMessage[]; enquiries: Enquiry[]; access: Access[]; picks: Pick[]; currency: Currency }
/** One line of an answer. It may open a tab, open a drafted note, or ask another question. */
export interface Item { title: string; note?: string; tab?: TabName; more?: string; offer?: { client: string; property: string }; ask?: string; button?: string }
/** What one smaller agent was asked to do, and what it found. */
export interface Part { agent: Helper; did: string; items: Item[] }
export interface DeskReply { text: string; parts: Part[]; next: string[]; publish?: string; tab?: TabName;
  /** Open the tab, or the drafted note, at once. */
  go?: boolean; draft?: { client: string; property: string };
  /** Beacon asked a question. The answer goes where {} is. */
  waiting?: string; about: { client?: string; property?: string } }

/** What Claude may return when it reads a request. Claude only names the job, the client, the property or the tab; the rules below still do the work. */
export const ACTIONS = ['today', 'brief', 'offer', 'whatsapp', 'replies', 'fit', 'draft', 'who_suits', 'publish', 'open', 'matches', 'help', 'how', 'unknown'] as const;
export type Action = (typeof ACTIONS)[number];
export const TABS: TabName[] = ['Inbox', 'Clients', 'Properties', 'WhatsApp', 'Agent activity'];
type Names = { clients: Client[]; properties: Property[] };
export interface DeskIntent { action: Action; client?: string; property?: string; tab?: TabName; how?: string }

/** Checks Claude's answer. Only known jobs, clients, properties and tabs are kept, so nothing can be made up. */
export function fromModel(raw: unknown, f: Names): DeskIntent | undefined {
  const x = (raw ?? {}) as Record<string, unknown>;
  const action = ACTIONS.find((a) => a === x.action);
  if (!action) return undefined;
  const client = f.clients.find((c) => c.id === x.client)?.id, property = f.properties.find((p) => p.id === x.property)?.id;
  const tab = TABS.find((t) => t === x.tab), how = STAFF_HOW.find((h) => h.key === x.how)?.key;
  if (action === 'how' && !how) return undefined;
  return { action, ...(client && { client }), ...(property && { property }), ...(tab && { tab }), ...(how && { how }) };
}

/**
 * Turns Claude's reading into the plain request the rules already understand, using full names so nothing is guessed.
 * Gives nothing back when Claude did not understand either, and then the rules read the adviser's own words.
 */
export function requestFor(i: DeskIntent, f: Names): string | undefined {
  const c = f.clients.find((x) => x.id === i.client)?.contact, p = f.properties.find((x) => x.id === i.property)?.name;
  switch (i.action) {
    case 'today': return 'What needs my attention today?';
    case 'brief': return c ? `Brief me on ${c}` : 'Brief me';
    case 'offer': return c ? `What can I offer ${c}?` : 'Which clients have matches?';
    case 'whatsapp': return c ? `What did WhatsApp tell us about ${c}?` : 'What did WhatsApp tell us?';
    case 'replies': return c ? `Show the enquiries from ${c}` : 'Show me the enquiries';
    case 'fit': return c && p ? `Does ${p} suit ${c}?` : p ? `Who would suit ${p}?` : c ? `What can I offer ${c}?` : undefined;
    case 'draft': return c && p ? `Draft a note to ${c} about ${p}` : p ? `Draft a note about ${p}` : c ? `Draft a note to ${c}` : 'Draft a note';
    case 'who_suits': return p ? `Who would suit ${p}?` : 'Which clients have matches?';
    case 'publish': return p ? `Publish ${p}` : 'Publish a draft';
    case 'open': return i.tab ? `Open ${i.tab}` : undefined;
    case 'matches': return 'Which clients have matches?';
    case 'help': return 'What can you do?';
    // Each fixed question leads the rules back to its own answer
    case 'how': return STAFF_HOW.find((h) => h.key === i.how)?.q;
    default: return undefined;
  }
}

export const HELLO = ['What needs my attention today?', 'Brief me on Sara', 'What can I offer Daniel?', 'What did WhatsApp tell us about Maya?'];

const COMMON = new Set(['hotel', 'house', 'park', 'centre', 'center', 'offices', 'office', 'tower', 'retail', 'quarter', 'trade', 'distribution', 'logistics', 'exchange', 'mall', 'business', 'yard', 'city', 'data', 'place', 'plaza', 'building', 'residence', 'residences', 'campus', 'street', 'confidential', 'hotels', 'mixed', 'sale', 'private']);
const wordsOf = (t: string) => t.toLowerCase().replace(/[’']s\b/g, '').match(/[a-zà-ÿ0-9]+/g) ?? [];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function clientIn(text: string, clients: Client[]): Client | undefined {
  const said = new Set(wordsOf(text));
  return clients.find((c) => wordsOf(c.contact).some((w) => said.has(w)) || text.toLowerCase().includes(c.organisation.toLowerCase()))
    // A spoken first name may be spelled differently, such as Sarah for Sara
    ?? clients.find((c) => [...said].some((w) => soundsLike(w, wordsOf(c.contact)[0] ?? '')));
}
/** A property by its full name, or by words only it uses. A tie means we do not know, so nothing is guessed. */
export function propertyIn(text: string, list: Property[]): Property | undefined {
  const t = text.toLowerCase(), whole = list.filter((p) => t.includes(p.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0];
  if (whole) return whole;
  const said = new Set(wordsOf(text));
  const scored = list.map((p) => ({ p, n: wordsOf(p.name).filter((w) => w.length > 3 && !COMMON.has(w) && said.has(w)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  if (scored.length) return scored[0].n !== scored[1]?.n ? scored[0].p : undefined;
  // Only long, unusual words may be slightly different, as speech can mishear a name
  const near = list.filter((p) => wordsOf(p.name).some((w) => w.length > 5 && !COMMON.has(w) && [...said].some((x) => soundsLike(x, w))));
  return near.length === 1 ? near[0] : undefined;
}

/** Answers a request. If Beacon had asked a question, a short answer completes the earlier request. */
export function ask(said: string, f: DeskFacts, last: DeskReply['about'] = {}, waiting?: string): DeskReply {
  const text = called(said);
  if (waiting && wordsOf(text).length <= 6 && !/^\s*(no|never ?mind|cancel|stop|what|which|who|how|open|publish|brief)\b/i.test(text)) {
    const r = route(complete(waiting, text), f, last);
    if (!r.waiting && (r.about.client || r.about.property)) return r;
  }
  return route(text, f, last);
}

function route(text: string, f: DeskFacts, last: DeskReply['about']): DeskReply {
  const t = text.toLowerCase(), has = (r: RegExp) => r.test(t);
  const points = has(/\b(them|they|their|her|him|his|it|this|that|one)\b/);
  const p = propertyIn(text, f.properties) ?? (points ? f.properties.find((x) => x.id === last.property) : undefined);
  const c = clientIn(text, f.clients) ?? (points ? f.clients.find((x) => x.id === last.client) : undefined);
  const about = { client: c?.id, property: p?.id };
  const say = (words: string, more: Partial<DeskReply> = {}): DeskReply => ({ text: words, parts: [], next: [], about, ...more });
  const first = c?.contact.split(' ')[0] ?? '';

  // "How do I…" and "where is…": a fixed help answer, so Beacon never makes up instructions. Requests about a named client or property are tasks
  const helpWith = !clientIn(text, f.clients) && !propertyIn(text, f.properties) && howFor(text, STAFF_HOW);
  if (helpWith) return say(helpWith.text, { next: helpWith.next ? [helpWith.next] : [] });

  const price = (x: Property) => `${x.city} · ${money(priceUsd(x), f.currency)} · ${x.netYieldPct.toFixed(1)}%`;
  const sent = (who: string, what: string) => f.picks.some((k) => k.clientId === who && k.propertyId === what);
  const unsent = (who: Client) => matchesFor(who, f).filter((x) => !sent(who.id, x.id));
  const waiting = (who?: string) => ({ asks: f.enquiries.filter((e) => !e.reply && (!who || e.clientId === who)), access: f.access.filter((a) => a.status === 'requested' && (!who || a.clientId === who)) });
  const offer = (who: Client, x: Property): Item => ({ title: x.name, note: price(x), offer: { client: who.id, property: x.id }, button: 'See the draft' });

  const inboxPart = (who?: string): Part | undefined => {
    const w = waiting(who), name = (id: string) => f.clients.find((x) => x.id === id)!.contact;
    if (!w.asks.length && !w.access.length) return undefined;
    return { agent: 'Adviser Assistant', did: w.asks.length ? `Drafted ${plural(w.asks.length, 'reply', 'replies')} for you to check` : 'Found requests waiting for you', items: [
      ...w.asks.map((e) => ({ title: name(e.clientId), note: f.properties.find((x) => x.id === e.propertyId)?.name ?? 'General question', tab: 'Inbox' as const, button: 'Open' })),
      ...w.access.map((a) => ({ title: name(a.clientId), note: `Asks to see ${f.properties.find((x) => x.id === a.propertyId)?.name ?? 'a private sale'}`, tab: 'Inbox' as const, button: 'Open' }))].slice(0, 4) };
  };
  const notesPart = (who: Client, all: boolean): Part => {
    const d = detailsFor(f.whatsapp, who.id);
    return { agent: 'WhatsApp agent', did: d.length ? `Found ${plural(d.length, 'detail')} from your messages` : 'Found nothing from your messages', items: d.slice(0, all ? 8 : 3).map((x) => ({ title: x.text, note: x.kind })) };
  };
  const dealsPart = (who: Client, n: number): Part => {
    const l = unsent(who), done = matchesFor(who, f).length - l.length;
    return { agent: 'Deal Scout', did: l.length ? `Found ${plural(l.length, 'full match', 'full matches')} not sent yet` : done ? 'Every full match has been sent' : 'Found no full match today', items: l.slice(0, n).map((x) => offer(who, x)) };
  };

  const sending = has(/\b(send|draft|write|pitch|share)\b/);

  // Publish a draft. It is checked first and needs the adviser's yes
  if (has(/\b(publish|go live|make .* live)\b/)) {
    const drafts = f.properties.filter((x) => x.status === 'draft');
    const d = p ?? (drafts.length === 1 ? drafts[0] : undefined);
    if (d && d.status === 'draft') {
      const who = f.clients.filter((x) => fit(d, x.criteria).full);
      return say(`Publish ${d.name}? All clients will be able to see it in the portal.`, { publish: d.id, about: { property: d.id }, parts: [{ agent: 'Deal Scout', did: who.length ? `Will alert ${plural(who.length, 'client')}` : 'Will alert nobody, because it is not a full match for any client', items: who.map((x) => ({ title: x.contact, note: 'Meets all 5 criteria' })) }] });
    }
    if (p) return say(`${p.name} is ${p.status === 'live' ? 'already live' : 'archived. You can publish it again in Properties'}.`, { tab: 'Properties' });
    return drafts.length ? say('Which draft should I publish?', { waiting: 'Publish {}', next: drafts.slice(0, 4).map((x) => `Publish ${x.name}`) }) : say('There are no drafts to publish.', { tab: 'Properties' });
  }
  if (has(/\bwhats ?app\b/) && !has(/\bopen\b/)) {
    if (c) return say(`Here is what your messages added to ${first}’s record.`, { parts: [notesPart(c, true)], next: [`Brief me on ${first}`, `What can I offer ${first}?`] });
    const l = f.clients.map((x) => ({ x, n: detailsFor(f.whatsapp, x.id).length })).filter((x) => x.n);
    return say('These client records have details from WhatsApp.', { parts: [{ agent: 'WhatsApp agent', did: `Updated ${plural(l.length, 'client record')}`, items: l.map(({ x, n }) => ({ title: x.contact, note: plural(n, 'detail'), ask: `What did WhatsApp tell us about ${x.contact}?`, button: 'Show' })) }], tab: 'WhatsApp' });
  }
  const open = /\b(?:open|go to|take me to)\b.*?\b(inbox|clients?|propert(?:y|ies)|whatsapp|activity)\b/.exec(t);
  if (open) {
    const tab = ({ i: 'Inbox', c: 'Clients', p: 'Properties', w: 'WhatsApp', a: 'Agent activity' } as const)[open[1][0] as 'i'];
    return say(`Opening ${tab}.`, { tab, go: true });
  }
  if (has(/\b(repl(y|ies)|enquir(y|ies)|inbox|answer|access requests?)\b/)) {
    const part = inboxPart(c?.id);
    return part ? say('The replies are drafted. Nothing is sent until you approve it.', { parts: [part], tab: 'Inbox', go: true }) : say(c ? `Nothing from ${first} is waiting for an answer.` : 'Your inbox is clear.', { next: ['What needs my attention today?'] });
  }
  // One client and one property: check the fit, then draft the note
  if (c && p) {
    if (p.status !== 'live') return say(`${p.name} is not live, so it cannot be sent yet.`, { next: p.status === 'draft' ? [`Publish ${p.name}`] : [] });
    const x = fit(p, c.criteria);
    return say(`${p.name} meets ${x.met} of ${first}’s 5 criteria.${sent(c.id, p.id) ? ' You have already sent it.' : ''}${sending ? ' The draft is open for you to check and send.' : ''}`, { ...(sending && { draft: { client: c.id, property: p.id } }), parts: [
      { agent: 'Deal Scout', did: x.full ? 'Checked the criteria. All 5 are met' : x.near ? `Misses one: ${missText(p, c, f.currency)}` : `Misses ${x.missed.join(', ').toLowerCase()}`, items: [] },
      { agent: 'Adviser Assistant', did: `Drafted a note to ${first}. You check and send it`, items: [offer(c, p)] }] });
  }
  if (p && sending) {
    const l = f.clients.filter((x) => fit(p, x.criteria).full);
    return say(`Which client should I draft it for?${l.length ? ` ${p.name} is a full match for ${l.map((x) => x.contact).join(', ')}.` : ''}`, { waiting: `Draft a note to {} about ${p.name}`, next: (l.length ? l : nearFor(p, f.clients)).slice(0, 4).map((x) => `Draft a note to ${x.contact.split(' ')[0]} about ${p.name}`) });
  }
  if (p) {
    const full = f.clients.filter((x) => fit(p, x.criteria).full), near = nearFor(p, f.clients), live = p.status === 'live';
    const row = (x: Client, note: string): Item => ({ title: x.contact, note: sent(x.id, p.id) ? `${note}. Already sent` : note, ...(live && { offer: { client: x.id, property: p.id }, button: 'See the draft' }) });
    return say(full.length + near.length ? `These clients could suit ${p.name}.` : `${p.name} is not close to any client’s criteria.`, { parts: [{ agent: 'Deal Scout', did: `${plural(full.length, 'full match', 'full matches')}, ${near.length} ${near.length === 1 ? 'misses' : 'miss'} by one`, items: [...full.map((x) => row(x, 'Meets all 5 criteria')), ...near.map((x) => row(x, `Misses one: ${missText(p, x, f.currency)}`))] }], next: p.status === 'draft' ? [`Publish ${p.name}`] : [] });
  }
  if (c && has(/\b(offer|match(es)?|suit|send|draft|write|pitch|propert(y|ies)|deals?)\b/)) return say(unsent(c).length ? `These fit ${first} best. Open a draft to check and send it.` : `I have nothing new to offer ${first} today.`, { parts: [dealsPart(c, 4)], next: [`Brief me on ${first}`] });
  if (c) {
    const k = c.criteria, inbox = inboxPart(c.id);
    return say(`${c.contact}, ${c.organisation}. Wants ${k.assetClasses.map((a) => (a.startsWith('Industrial') ? 'logistics' : a.toLowerCase())).join(', ')} in ${k.regions.join(', ')}, from ${money(k.minPriceUsd, f.currency)} to ${money(k.maxPriceUsd, f.currency)}, with a yield of ${k.minYieldPct.toFixed(1)}% or more.`, { parts: [...(inbox ? [inbox] : []), notesPart(c, false), dealsPart(c, 2)], tab: 'Clients' });
  }
  if (has(/\b(brief|prepare)\b/)) return say('Which client should I brief you on?', { waiting: 'Brief me on {}', next: f.clients.slice(0, 4).map((x) => `Brief me on ${x.contact.split(' ')[0]}`) });
  if (sending && !has(/\b(who|which)\b/)) return say('Which client is it for?', { waiting: 'What can I offer {}?', next: [...f.clients].sort((a, b) => unsent(b).length - unsent(a).length).slice(0, 4).map((x) => `What can I offer ${x.contact.split(' ')[0]}?`) });
  if (has(/\b(who|which clients?|match(es)?|call|offer|send|draft)\b/)) {
    const l = f.clients.map((x) => ({ x, n: unsent(x).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
    return l.length ? say('These clients have full matches you have not sent yet.', { parts: [{ agent: 'Deal Scout', did: `Checked ${plural(f.clients.length, 'client')}`, items: l.map(({ x, n }) => ({ title: x.contact, note: `${plural(n, 'match', 'matches')} to send`, ask: `What can I offer ${x.contact}?`, button: 'Show' })) }] }) : say('Every full match has been sent.');
  }
  if (has(/\b(today|attention|waiting|to do|priorit\w*|urgent|summary|update|overview|next|happening|new|news)\b/)) {
    const inbox = inboxPart(), review = f.clients.filter((x) => toReview(f.whatsapp, x.id).length), n = f.clients.reduce((m, x) => m + unsent(x).length, 0), drafts = f.properties.filter((x) => x.status === 'draft').length;
    const parts: Part[] = [];
    if (inbox) parts.push(inbox);
    if (review.length) parts.push({ agent: 'WhatsApp agent', did: 'Found criteria for you to review', items: review.map((x) => ({ title: x.contact, note: toReview(f.whatsapp, x.id).map((d) => d.text).join('. '), tab: 'Clients' as const, more: `&client=${x.id}`, button: 'Review' })) });
    if (n) parts.push({ agent: 'Deal Scout', did: `Found ${plural(n, 'match', 'matches')} to send`, items: [{ title: 'See who they suit', ask: 'Which clients have matches?', button: 'Show' }] });
    return say(parts.length ? `I checked with your agents.${inbox ? '' : ' Your inbox is clear.'}${drafts ? ` ${plural(drafts, 'property is', 'properties are')} in draft.` : ''}` : 'Nothing is waiting for you.', { parts, next: drafts ? ['Publish a draft'] : [] });
  }
  if (has(/\b(help|what can you|how do you|hello|hi|agents?)\b/)) return say('Tell me what you need, and I pass it to the right agent.', { parts: [
    { agent: 'Deal Scout', did: 'Matches properties to clients', items: [] }, { agent: 'Adviser Assistant', did: 'Drafts replies and match notes', items: [] }, { agent: 'WhatsApp agent', did: 'Adds details from your messages to client records', items: [] }], next: HELLO });
  return say('Sorry, I did not understand that. Try naming a client or a property.', { next: HELLO });
}
