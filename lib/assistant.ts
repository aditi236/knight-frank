/**
 * Atlas Agent, the portal's assistant, in two steps:
 *   1. understand(): turns a question into an Intent. Rules do this here; Claude can do it instead (see app/api/understand).
 *   2. answer(): runs the Intent with the portal's own search engine and writes the reply from property records.
 * Every figure comes from step 2, so neither the rules nor an AI model can invent one.
 */
import { CLASSES, EMPTY, fit, incomeUsd, link, money, parentsOf, priceUsd, REGIONS, search, sortBy, SORTS, toQuery, USD_PER, type Filters, type Sort } from './search.ts';
import { applyDelta, changesBetween, criteriaProblem, type Delta } from './criteria.ts';
import { complete } from './speech.ts';
import { CLIENT_HOW, howFor } from './howto.ts';
import type { Client, Criteria, Currency, Property, Update } from './types.ts';

export const KINDS = ['search', 'compare', 'property', 'best', 'count', 'average', 'enquire', 'updates', 'explain', 'advice', 'help', 'clear', 'unknown', 'open', 'save', 'unsave', 'currency', 'access', 'criteria', 'how'] as const;
/** Requests the rules recognise exactly, so they never need an AI model. */
export const TASKS: readonly string[] = ['open', 'save', 'unsave', 'currency', 'access', 'criteria'];
export const PAGES = ['dashboard', 'portal', 'portfolio', 'documents', 'activity', 'criteria', 'memorandum'] as const;
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'AED'] as const;
export const TOPICS = ['price', 'yield', 'income', 'size', 'tenure', 'lease', 'occupancy', 'tenant', 'risk', 'fit', 'seller', 'documents'] as const;
export const METRICS = ['yield', 'priceLow', 'priceHigh', 'income', 'size', 'lease', 'occupancy'] as const;
export const SET_NAMES = ['recommended', 'picks', 'shortlist', 'viewed'] as const;
export type Kind = (typeof KINDS)[number];
export type Topic = (typeof TOPICS)[number];
export type Metric = (typeof METRICS)[number];
type SetName = (typeof SET_NAMES)[number];

export interface Intent {
  kind: Kind;
  filters: Filters;
  ids: string[];
  sort?: Sort;
  limit?: number;
  topic?: Topic;
  metric?: Metric;
  set?: SetName;
  map?: boolean;
  term?: string;
  unknownPlace?: string;
  page?: (typeof PAGES)[number];
  to?: Currency;
  delta?: Delta;
  ignored?: string[]; // limits the client asked for that the portal cannot apply
  how?: string; // which fixed help answer, from CLIENT_HOW
}

export interface Context {
  deals: Property[]; // already masked for this client
  client: Client;
  currency: Currency;
  previous: Filters; // what the portal shows now
  previousSet?: string;
  propertyId?: string; // the property page that is open
  lastIds: string[]; // properties in the last answer
  shortlist: string[];
  picks: string[];
  viewed: string[];
  updates: Update[];
  access?: Record<string, 'requested' | 'approved'>;
}

/** Small things the assistant does at once. Each can be undone. */
export type Act = { type: 'save' | 'unsave'; ids: string[] } | { type: 'currency'; to: Currency };
/** Things that reach the adviser or change what is recommended. The client confirms each one. */
export type Confirm = { type: 'access'; id: string } | { type: 'criteria'; next: Criteria; rows: [string, string, string][] };

export interface Reply {
  act?: Act;
  confirm?: Confirm;
  editCriteria?: boolean;
  text: string;
  ids: string[];
  table?: boolean;
  filters?: Filters;
  set?: SetName;
  href?: string;
  /** The property whose memorandum downloads as a PDF. */
  download?: string;
  next: string[];
  enquire?: { propertyId?: string };
  /** The agent asked a question. The answer goes where {} is, and the request then carries on. */
  waiting?: string;
}

/* ---------- words people use ---------- */

const IND = CLASSES[0];
const REGION_WORDS: [RegExp, string][] = [
  [/rest of the world|latin america|south america/, 'Rest of the World'], [/middle east(ern)?|\bgcc\b|\bgulf\b|\bmena\b/, 'Middle East'],
  [/united kingdom|great britain|\bbritain\b|\bbritish\b|\bengland\b|\bu\.?k\.?\b/, 'UK'], [/united states( of america)?|\busa\b|\bu\.s\.(a\.)?|\bamerican?\b|\bthe states\b/, 'USA'],
  [/\beurope(an)?\b/, 'Europe'], [/\baustralian?\b/, 'Australia'], [/\basian?\b/, 'Asia'], [/\bafrican?\b/, 'Africa'],
];
const COUNTRY_WORDS: [RegExp, string][] = [
  [/\buae\b|\bu\.a\.e\.?|\bemirates\b|\bemirati\b/, 'United Arab Emirates'], [/\bksa\b|\bsaudi( arabian?)?\b/, 'Saudi Arabia'], [/\bholland\b|\bdutch\b/, 'Netherlands'], [/\bgerman\b/, 'Germany'], [/\bfrench\b/, 'France'],
  [/\bspanish\b/, 'Spain'], [/\bpolish\b/, 'Poland'], [/\baustrian\b/, 'Austria'], [/\bportuguese\b/, 'Portugal'], [/\bjapanese\b/, 'Japan'], [/\bindian\b/, 'India'], [/\bkenyan\b/, 'Kenya'],
  [/\bmoroccan\b/, 'Morocco'], [/\bmexican\b/, 'Mexico'], [/\bcanadian\b/, 'Canada'], [/\bbrazilian\b/, 'Brazil'], [/\bqatari\b/, 'Qatar'],
];
const CLASS_WORDS: [RegExp, string][] = [
  [/industrial,? (and )?logistics( (and|&) data( cent(re|er)s?)?)?|\blogistics?\b|\bindustrials?\b|\bsheds?\b/, IND], [/\bretail\b|\bshops?\b|\bshopping\b/, 'Retail'], [/\boffices?\b/, 'Offices'],
  [/\bhotels?\b|\bhospitality\b/, 'Hotels'], [/\bmixed[- ]use\b/, 'Mixed Use'], [/\bspecialist\b|\bmiscellaneous\b|\bhealthcare\b|\bother (assets?|properties|property)\b/, 'Other'],
];
const TYPE_WORDS: [RegExp, string][] = [
  [/\bdata cent(re|er)s?\b/, 'Data centre'], [/\bwarehouses?\b/, 'Warehouse'], [/\bmalls?\b/, 'Mall'], [/\bretail parks?\b/, 'Retail park'], [/\bshopping cent(re|er)s?\b/, 'Shopping centre'],
  [/\bcare homes?\b/, 'Care homes'], [/\bschools?\b|\beducation(al)?\b|\bcampus(es)?\b/, 'Education'], [/\bstudent (housing|homes?|accommodation)\b/, 'Student housing'], [/\blab(oratorie)?s?\b|\blaboratory\b/, 'Laboratories'],
  [/\bmedical( offices?| cent(re|er)s?)?\b/, 'Medical offices'], [/\bresorts?( hotels?)?\b/, 'Resort hotel'], [/\bcity hotels?\b/, 'City hotel'],
];
const GENERIC = new Set('hotel hotels house park centre center campus office offices the and of retail logistics distribution warehouse trade data main care medical international school academy garden harbour quay row lane square plaza mall lodge court point freight hub industrial student learning portfolio residence village street road city labs marina bay grand international shopping marketplace commons yard yards temple quarter crescent valley star lone central coral maple granville lakefront river foundry confidential'.split(' '));

export const GLOSSARY: Record<string, string> = {
  'net yield': 'Net yield is the yearly income after running costs, divided by the asking price. A property that earns $7m a year and costs $100m has a 7% net yield. It does not include any change in value.',
  freehold: 'Freehold means you own the building and the land with no end date.',
  leasehold: 'Leasehold means you own the property for a set number of years. The land belongs to someone else, so always check how many years are left.',
  nda: 'An NDA is a confidentiality agreement. You accept it before Knight Frank shares the details of a private sale.',
  gla: 'GLA is gross lettable area: the total space that can be let. NLA, net lettable area, leaves out shared space such as corridors, and is common for offices.',
  memorandum: 'An investment memorandum is the detailed document about a property: its income, leases, condition and price.',
  'average lease': 'The average lease left is how many years tenants are still committed to pay rent, on average. Longer usually means steadier income.',
};
const TERM_WORDS: [RegExp, string][] = [[/\b(net )?yields?\b/, 'net yield'], [/\bfreehold\b/, 'freehold'], [/\bleasehold\b/, 'leasehold'], [/\bnda\b|confidentiality/, 'nda'], [/\b[gn]la\b/, 'gla'], [/memorandum|\bim\b/, 'memorandum'], [/average lease|\bwault\b/, 'average lease']];

const TOPIC_WORDS: [RegExp, Topic][] = [
  [/risks?\b|\bcheck(ing)?\b|concerns?|problems?|downsides?|issues?|\bcatch\b|wrong with|weakness|worr/, 'risk'], [/\bfits?\b|\bsuits?\b|criteria|\bwhy\b/, 'fit'], [/who (is|are)? ?(selling|acting)|\bseller\b|act(s|ing)? for|represent/, 'seller'],
  [/memorandum|brochure|documents?|\bpdf\b|\bim\b/, 'documents'], [/occup|vacan|\bempty\b|how full/, 'occupancy'], [/tenants?\b/, 'tenant'], [/\bleases?\b|\bwault\b/, 'lease'], [/freehold|leasehold|tenure/, 'tenure'],
  [/yield/, 'yield'], [/income|\brent(al|s)?\b|\bearns?\b/, 'income'], [/\bsize\b|how (big|large)|\barea\b|square (met|f)|\b[gn]la\b/, 'size'], [/price|\bcosts?\b|asking|how much|worth/, 'price'],
];
const METRIC_WORDS: [RegExp, Metric][] = [
  [/(longest|best|most secure).{0,16}leases?/, 'lease'], [/(highest|best|fullest).{0,12}occupan|most (occupied|full)|fullest/, 'occupancy'], [/(highest|top|best|most)[- ]?(net )?(yield|yielding)/, 'yield'],
  [/cheapest|lowest[- ](asking )?pric|least expensive/, 'priceLow'], [/most expensive|highest[- ](asking )?pric|priciest/, 'priceHigh'], [/(highest|most|biggest|best).{0,6}(income|rent)/, 'income'], [/largest|biggest/, 'size'],
];
/* Tasks */
const CRITERIA = /\b(my|our)\b.{0,24}\b(criteria|preferences|budget|minimum|maximum|min|max|target|price range|deal size|yield|regions?|countries)\b/;
const CHANGE = /\b(change|update|set|add|remove|raise|lower|edit|include|increase|reduce|drop|adjust|make|widen|exclude|stop|delete)\b/;
const NEW_LIMIT = /\b(my|our) (new )?(budget|minimum|maximum|target)\b.{0,16}\b(is|are|should be)\b.*\d/;
const INTO_CURRENCY = /\b(?:in|to|into|use|using|currency)\s+(?:the\s+)?(us dollars?|dollars?|usd|euros?|eur|pounds?|sterling|gbp|dirhams?|aed|riyals?|sar|qar|rupees?|inr|yen|jpy|[$€£])/;
const METRIC_SORT: Partial<Record<Metric, Sort>> = { yield: 'yield', priceLow: 'priceLow', priceHigh: 'priceHigh', income: 'income', size: 'size' };
const COUNT: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 };

/* ---------- step 1: understand ---------- */

/** Lower case, no accents, same length as the original so positions still line up. */
const plain = (t: string) => [...t].map((c) => { const x = c.normalize('NFD')[0].toLowerCase(); return x === '’' ? "'" : x; }).join('');
const NOT = /(excluding|exclude|except( for)?|without|not|no|other than|avoid|remove|drop|apart from)\s+((the|any|in)\s+)*$/;
const CUR = String.raw`us\$|€|£|\$|\b(?:eur|gbp|usd|aed|dhs|sar|qar)\b`;
const AMOUNT = new RegExp(String.raw`(${CUR})?\s*(\d[\d,]*(?:\.\d+)?)\s*(%|per ?cent\b|percent\b|million\b|mn\b|mil\b|sq\.? ?m\b|sqm\b|m2\b|m²|square met(?:re|er)s?\b|sq\.? ?ft\b|square feet\b|billion\b|bn\b|thousand\b|k\b|m\b)?\s*(${CUR}|euros?\b|pounds?\b|sterling\b|dollars?\b|dirhams?\b|riyals?\b)?`, 'g');
const curOf = (t = ''): string | undefined => (/€|eur/.test(t) ? 'EUR' : /£|gbp|pound|sterling/.test(t) ? 'GBP' : /aed|dhs|dirham/.test(t) ? 'AED' : /sar|riyal/.test(t) ? 'SAR' : /qar/.test(t) ? 'QAR' : /\$|usd|dollar/.test(t) ? 'USD' : undefined);

interface Amount { at: number; end: number; value: number; unit: 'pct' | 'area' | 'money' | 'bare'; scaled: boolean; cur?: string }

function amounts(t: string): Amount[] {
  return [...t.matchAll(AMOUNT)].map((m) => {
    const n = Number(m[2].replace(/,/g, '')), u = m[3] ?? '', cur = curOf(m[1]) ?? curOf(m[4]);
    const base = { at: m.index + (m[0].length - m[0].trimStart().length), end: m.index + m[0].trimEnd().length, cur };
    if (/%|cent/.test(u)) return { ...base, value: n, unit: 'pct' as const, scaled: true };
    if (/ft|feet/.test(u)) return { ...base, value: Math.round(n * 0.092903), unit: 'area' as const, scaled: true };
    if (/sq|m2|m²/.test(u)) return { ...base, value: n, unit: 'area' as const, scaled: true };
    if (/^(m|mn|mil|million)$/.test(u)) return { ...base, value: n, unit: 'money' as const, scaled: true };
    if (/^b|billion/.test(u)) return { ...base, value: n * 1000, unit: 'money' as const, scaled: true };
    if (/^(k|thousand)$/.test(u)) return { ...base, value: n / 1000, unit: 'money' as const, scaled: true };
    if (n >= 100000) return { ...base, value: n / 1e6, unit: 'money' as const, scaled: true };
    return { ...base, value: n, unit: cur ? 'money' as const : 'bare' as const, scaled: false };
  });
}

const MAX_BEFORE = /(below|under|less than|up to|at most|maximum( of)?|max( of)?|(no|not) (more|higher|over|above) ?(than)?|cheaper than|lower than|within|<=?|≤)\s*$/;
const MIN_BEFORE = /(above|over|more than|at least|minimum( of)?|min( of)?|greater than|higher than|from|exceeding|starting at|(no|not) (less|lower|below|under) ?(than)?|>=?|≥)\s*$/;
const STRICT = /(above|over|more than|greater than|higher than|exceeding|>)\s*$/;

export function understand(text: string, context: Context): Intent {
  const t = plain(text).replace(/income[- ]producing|income[- ]generating/g, (m) => ' '.repeat(m.length));
  // A change to saved criteria must not pick up the search on screen
  const changing = (CRITERIA.test(t) && CHANGE.test(t)) || NEW_LIMIT.test(t);
  const ctx = changing ? { ...context, previous: { ...EMPTY } } : context;
  let left = t;
  const blank = (at: number, n: number) => { left = left.slice(0, at) + ' '.repeat(n) + left.slice(at + n); };
  const has = (r: RegExp) => r.test(t);

  /* properties named in the question */
  const named: string[] = [];
  const places = new Set(ctx.deals.flatMap((p) => plain(`${p.city} ${p.country} ${p.region}`).split(/\s+/)));
  const tokens = ctx.deals.map((p) => ({ p, full: plain(p.name), words: plain(p.name).split(/[\s']+/).filter((w) => w.length > 3 && !GENERIC.has(w) && !places.has(w)) }));
  for (const x of [...tokens].sort((a, b) => b.full.length - a.full.length)) {
    const i = left.indexOf(x.full.replace(/^the /, ''));
    if (i >= 0 && !x.full.startsWith('confidential')) { named.push(x.p.id); blank(i, x.full.replace(/^the /, '').length); }
  }
  for (const x of tokens) {
    if (named.includes(x.p.id)) continue;
    const w = x.words.find((k) => new RegExp(`\\b${k}\\b`).test(left) && tokens.filter((o) => o.words.includes(k)).length === 1);
    if (!w) continue;
    named.push(x.p.id);
    // Take out the rest of the name too, so "Miradouro hotel" is not also read as a search for hotels
    for (const k of plain(x.p.name).split(/[\s']+/)) { const m = new RegExp(`\\b${k}\\b`).exec(left); if (m) blank(m.index, k.length); }
  }
  named.sort((a, b) => order(a) - order(b));
  function order(id: string) { const p = tokens.find((x) => x.p.id === id)!; const at = [p.full, ...p.words].map((w) => t.indexOf(w)).filter((i) => i >= 0); return Math.min(...at); }

  /* places and kinds of property */
  const up = parentsOf(ctx.deals);
  const yes = { regions: [] as string[], countries: [] as string[], cities: [] as string[], classes: [] as string[], types: [] as string[] };
  const no = { regions: [] as string[], countries: [] as string[], cities: [] as string[], classes: [] as string[], types: [] as string[] };
  let lastNo = -1;
  const take = (r: RegExp, key: keyof typeof yes, value: string) => {
    for (let m = r.exec(left); m; m = r.exec(left)) {
      const before = t.slice(0, m.index);
      const joined = lastNo >= 0 && m.index > lastNo && /^\s*(,|and|or|nor)\s*(the\s+)?$/.test(t.slice(lastNo, m.index));
      const out = NOT.test(before) || joined;
      if (out) lastNo = m.index + m[0].length;
      const into = out ? no : yes;
      if (!into[key].includes(value)) into[key].push(value);
      blank(m.index, m[0].length);
    }
  };
  const esc = (w: string) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  const regionLike = /^(australia|united kingdom|united states)$/;
  for (const c of Object.keys(up.country).sort((a, b) => b.length - a.length)) if (!regionLike.test(plain(c))) take(esc(plain(c)), 'countries', c);
  for (const [r, c] of COUNTRY_WORDS) if (up.country[c]) take(r, 'countries', c);
  for (const c of Object.keys(up.city).sort((a, b) => b.length - a.length)) if (!up.country[c]) take(esc(plain(c)), 'cities', c);
  // "US" only counts in capitals or after "the", so "show us" is not read as America
  for (const m of text.matchAll(/\bUS\b(?!\$)|\bthe us\b/g)) if (left.slice(m.index, m.index + m[0].length).trim()) { yes.regions.push('USA'); blank(m.index, m[0].length); }
  for (const [r, v] of REGION_WORDS) take(r, 'regions', v);
  for (const [r, v] of TYPE_WORDS) if (up.type[v]) take(r, 'types', v);
  for (const [r, v] of CLASS_WORDS) take(r, 'classes', v);
  // A type already implies its class: "resort hotels" should not also mean every hotel
  if (yes.types.length) yes.classes = yes.classes.filter((c) => !yes.types.some((x) => up.type[x] === c));

  const anyPlace = has(/anywhere|everywhere|worldwide|\bglobal(ly)?\b|all regions|any region/);
  const anyClass = has(/all asset(s| classes)|any asset|all (types|kinds)|any (type|kind)/);
  const hasPlace = anyPlace || !!(yes.regions.length + yes.countries.length + yes.cities.length + no.regions.length + no.countries.length + no.cities.length);
  const hasClass = anyClass || !!(yes.classes.length + yes.types.length + no.classes.length + no.types.length);

  /* numbers */
  const num: Partial<Filters> = {};
  let money$: string | undefined, hasNum = false;
  const list = amounts(left);
  const fxd = (v: number, cur: string | undefined) => (cur === 'SAR' || cur === 'QAR' ? Math.round(v * USD_PER[cur] * 10) / 10 : v);
  const put = (kind: 'pct' | 'area' | 'income' | 'price', lo?: number, hi?: number, cur?: string, strict = false) => {
    hasNum = true;
    if (kind === 'pct') { if (lo != null) { num.yieldMin = lo; num.yieldOver = strict || undefined; } if (hi != null) num.yieldMax = hi; return; }
    if (kind === 'area') { if (lo != null) num.sizeMin = lo; if (hi != null) num.sizeMax = hi; return; }
    if (cur) money$ = cur;
    if (kind === 'income') { if (lo != null) num.incomeMin = fxd(lo, cur); return; }
    if (lo != null) num.priceMin = fxd(lo, cur);
    if (hi != null) num.priceMax = fxd(hi, cur);
  };
  const ignored: string[] = [];
  const skip = (what: string) => { if (!ignored.includes(what)) ignored.push(what); };
  for (let i = 0; i < list.length; i++) {
    const a = list[i], b = list[i + 1];
    const start = i ? list[i - 1].end : 0;
    const before = left.slice(start, a.at), clause = before.slice(-34);
    const gap = b && left.slice(a.end, b.at);
    if (b && (/^\s*(to|-|–|—)\s*$/.test(gap) || (/^\s*and\s*$/.test(gap) && /between\s*$/.test(before)))) {
      const unit = b.unit === 'bare' ? a.unit : b.unit;
      const lo = !a.scaled && b.scaled && unit === 'money' && b.value >= 1000 ? a.value * (a.value < 10 ? 1000 : 1) : a.value;
      const after = left.slice(b.end, b.end + 24);
      const isIncome = /income|\brent/.test(clause) || /^\s*(net |yearly |annual )?(income|rent)/.test(after);
      if (unit !== 'bare' || /yield|price/.test(clause)) put(unit === 'pct' || (unit === 'bare' && /yield/.test(clause)) ? 'pct' : unit === 'area' ? 'area' : isIncome ? 'income' : 'price', lo, b.value, b.cur ?? a.cur);
      i++;
      continue;
    }
    const after = left.slice(a.end, a.end + 24);
    const max = MAX_BEFORE.test(before) || /^\s*(or (less|below|lower|under)|max|and below)/.test(after);
    const min = !max && (MIN_BEFORE.test(before) || /^\s*(\+|plus\b|or (more|above|higher|over)|min|and above)/.test(after));
    // "200 rooms" and "5 years" are not prices, and the portal has no filter for them
    const noun = /^[\s-]*(?:or more |or less |plus |\+ ?)?(rooms?|keys|beds?|units?|tenants?|years?|yrs?|floors?|stars?)\b/.exec(after)?.[1];
    if (noun) { if (max || min) skip(/year|yr/.test(noun) ? 'lease length' : /room|key|bed/.test(noun) ? 'number of rooms' : `number of ${noun}`); continue; }
    let unit = a.unit;
    if (unit === 'bare' && changing && a.value >= 5 && /price|budget|deal size/.test(t) && !/yield/.test(clause)) unit = 'money';
    if (unit === 'bare') { if (/yield[a-z]*[^.]{0,14}$/.test(clause)) unit = 'pct'; else if ((max || min) && a.value >= 15) unit = 'money'; else if (min && a.value >= 3) unit = 'pct'; else continue; }
    if (unit === 'pct') { if (/occup|vacan|\blet\b/.test(clause + after)) { skip('occupancy'); continue; } if (max) put('pct', undefined, a.value); else put('pct', a.value, undefined, undefined, STRICT.test(before)); continue; }
    if (unit === 'area') { if (max) put('area', undefined, a.value); else put('area', a.value); continue; }
    if (/(income|\brent)[^,.]{0,20}$/.test(clause) || /^\s*(net |yearly |annual |of )*(income|rent)/.test(after)) { put('income', a.value, undefined, a.cur); continue; }
    if (min) put('price', a.value, undefined, a.cur);
    else if (/(around|about|roughly|approximately|near)\s*$/.test(before)) put('price', Math.round(a.value * 0.8), Math.round(a.value * 1.2), a.cur);
    else put('price', undefined, a.value, a.cur);
  }

  if (has(/\b(long|short|secure)\w*[- ](average )?(leases?|let|income)\b/) && !has(/\b(longest|shortest)\b/)) skip('lease length');

  /* tenure */
  let tenures: string[] | undefined;
  const lease = /\blease[- ]?hold\b/.exec(t), free = /\bfree[- ]?hold\b/.exec(t);
  if (lease && !free) tenures = NOT.test(t.slice(0, lease.index)) ? ['Freehold'] : ['Leasehold'];
  else if (free && !lease) tenures = NOT.test(t.slice(0, free.index)) ? ['Leasehold'] : ['Freehold'];
  else if (lease && free) tenures = NOT.test(t.slice(0, lease.index)) ? ['Freehold'] : NOT.test(t.slice(0, free.index)) ? ['Leasehold'] : [];

  /* "top three", "the 3 cheapest" */
  const lim = /\b(?:top|first|best)\s+(two|three|four|five|six|ten|\d{1,2})\b(?!\s*(%|m\b|million))/.exec(t) ?? /\b(two|three|four|five|six|ten|\d{1,2})\s+(?:highest|cheapest|largest|biggest|lowest|most|best|top|newest|latest)/.exec(t);
  const limit = lim ? Math.min(10, COUNT[lim[1]] ?? Number(lim[1])) || undefined : undefined;
  const metric = METRIC_WORDS.find(([r]) => r.test(t))?.[1];
  const sort: Sort | undefined = has(/newest|latest|recently added|most recent/) ? 'newest' : metric ? METRIC_SORT[metric]
    : has(/\bcheap(er)?\b(?! than)|(sort|order|rank).{0,12}price(?!.{0,10}high)/) ? 'priceLow' : has(/(sort|order|rank).{0,12}price/) ? 'priceHigh' : has(/(sort|order|rank).{0,12}yield/) ? 'yield' : has(/(sort|order|rank).{0,12}(size|area)/) ? 'size' : has(/(sort|order|rank).{0,12}income/) ? 'income' : undefined;

  /* new search, or a change to the one on screen? */
  const hasPrev = toQuery(ctx.previous).size > 0;
  const cue = has(/^\s*(and|now|only|just|also|add|include|what about|how about|same|but|then|switch to|remove|drop|make it|keep|plus)\b|\b(those|these|them|of these|as well|too|instead)\b/);
  const add = has(/\b(also|add|include|as well|too|plus)\b/);
  const refine = hasPrev && ((!hasPlace && !hasClass && !named.length) || (cue && !(hasPlace && hasClass && !add)));
  const f: Filters = refine ? { ...ctx.previous } : { ...EMPTY };
  const wholeList = has(/\b(all|every|everything)\b.{0,14}(propert|deal|opportunit|listing)|show (me )?everything/) && !hasPlace && !hasClass && !hasNum && !tenures;
  if (wholeList) Object.assign(f, EMPTY);

  if (hasPlace) {
    const union = (k: 'regions' | 'countries' | 'cities') => (refine && add ? [...new Set([...f[k], ...yes[k]])] : yes[k]);
    if (anyPlace || yes.regions.length + yes.countries.length + yes.cities.length) Object.assign(f, { regions: union('regions'), countries: union('countries'), cities: union('cities') });
    if (no.regions.length) f.regions = (f.regions.length ? f.regions : REGIONS).filter((r) => !no.regions.includes(r));
    if (no.countries.length + no.cities.length) {
      // "Europe except Germany" means every other country in Europe
      const inScope = Object.keys(up.country).filter((c) => (!f.regions.length || f.regions.includes(up.country[c])) && (!f.countries.length || f.countries.includes(c)));
      f.countries = inScope.filter((c) => !no.countries.includes(c));
      if (no.cities.length) f.cities = Object.keys(up.city).filter((c) => f.countries.includes(up.city[c]) && !no.cities.includes(c));
    }
  }
  if (hasClass) {
    if (anyClass || yes.classes.length + yes.types.length) Object.assign(f, { classes: refine && add ? [...new Set([...f.classes, ...yes.classes])] : yes.classes, types: refine && add ? [...new Set([...f.types, ...yes.types])] : yes.types });
    if (no.classes.length) f.classes = (f.classes.length ? f.classes : CLASSES).filter((c) => !no.classes.includes(c));
    if (no.types.length) f.types = Object.keys(up.type).filter((x) => !no.types.includes(x) && (!f.classes.length || f.classes.includes(up.type[x])));
  }
  if (tenures) f.tenures = tenures;
  if (num.priceMin != null || num.priceMax != null) { f.priceMin = num.priceMin; f.priceMax = num.priceMax; }
  if (num.yieldMin != null || num.yieldMax != null) { f.yieldMin = num.yieldMin; f.yieldMax = num.yieldMax; f.yieldOver = num.yieldOver; }
  if (num.incomeMin != null) f.incomeMin = num.incomeMin;
  if (num.sizeMin != null || num.sizeMax != null) { f.sizeMin = num.sizeMin; f.sizeMax = num.sizeMax; }
  if (num.priceMin != null || num.priceMax != null || num.incomeMin != null) f.priceCur = money$ === 'SAR' || money$ === 'QAR' ? 'USD' : ((money$ ?? ctx.currency) as Currency);
  let dropped = false;
  if (refine && has(/\b(remove|drop|ignore|clear|any|forget)\b/)) {
    const gone = (r: RegExp, patch: Partial<Filters>) => { if (has(r)) { Object.assign(f, patch); dropped = true; } };
    if (!hasNum) { gone(/\b(price|budget)\b/, { priceMin: undefined, priceMax: undefined }); gone(/\byield\b/, { yieldMin: undefined, yieldMax: undefined, yieldOver: undefined }); gone(/\bincome\b/, { incomeMin: undefined }); gone(/\bsize\b/, { sizeMin: undefined, sizeMax: undefined }); }
    gone(/\btenure\b/, { tenures: [] });
  }
  if (has(/\bconfidential\b|private sale|off[- ]market/)) f.q = 'confidential';
  const recognised = hasPlace || hasClass || hasNum || !!tenures || dropped || wholeList || !!sort || !!limit || f.q === 'confidential';

  /* what kind of request is it? */
  const base = { filters: f, ids: named, sort, limit, metric, map: has(/\bmap\b/) || undefined, ignored: ignored.length ? ignored : undefined };
  const is = (kind: Kind, more: Partial<Intent> = {}): Intent => ({ ...base, kind, ...more });
  const topic = TOPIC_WORDS.find(([r]) => r.test(t))?.[1];
  const pointing = has(/\b(this|it|its|that one|the property|here)\b/);
  const nth = /\b(first|second|third) (one|property)\b/.exec(t)?.[1];
  const byPlace = nth && ctx.lastIds[['first', 'second', 'third'].indexOf(nth)];
  const one = byPlace ? byPlace : named.length === 1 ? named[0] : ctx.propertyId && (pointing || (topic && !hasPlace && !hasClass && !hasNum && !metric)) ? ctx.propertyId : (pointing || (topic && !hasPlace && !hasClass && !hasNum && !metric)) && ctx.lastIds.length === 1 ? ctx.lastIds[0] : undefined;

  if (!t.trim()) return is('help');
  if (has(/^\s*(start (again|over)|clear( all)?( filters)?|reset)\b/)) return is('clear', { filters: { ...EMPTY } });
  if (has(/should (i|we) (buy|invest|sell|choose|pick)|good (buy|investment)|which (one )?should (i|we)|will (it|prices?|the (price|value)) .{0,12}(go up|rise|increase|grow|fall|drop)|guarantee|worth buying/)) return is('advice', { ids: one ? [one] : named });
  const term = TERM_WORDS.find(([r]) => r.test(t))?.[1];
  if (term && !named.length && !hasPlace && !hasClass && (has(/\bmeans?\b|\bexplain\b|\bdefin/) || has(/^\s*what('s| is| are)( an?)? (net yield|yield|freehold|leasehold|nda|gla|nla|im|memorandum|wault|investment memorandum)\s*\??\s*$/))) return is('explain', { term });
  // "How do I…" and "where is…": a fixed help answer, so Atlas never makes up instructions
  const helpWith = !named.length && !hasPlace && !hasClass && howFor(text, CLIENT_HOW);
  if (helpWith) return is('how', { how: helpWith.key });
  /* tasks and pages */
  if (changing) {
    const none = { regions: [], countries: [], cities: [], classes: [], types: [] };
    const taking = has(/\b(remove|drop|exclude|stop|take|delete)\b/) && !has(/\badd\b/);
    // "minimum price to $50m" reads as an upper limit, so put it on the right side
    const low = num.priceMin == null && has(/\b(min\w*|lowest)\b[^%]{0,16}\b(price|budget|deal)|\b(price|budget|deal size)\b.{0,12}\bmin/);
    const usd = (v?: number) => (v == null ? undefined : v * USD_PER[f.priceCur] * 1e6);
    const delta: Delta = {
      add: taking ? none : yes, remove: taking ? { regions: [...yes.regions, ...no.regions], countries: [...yes.countries, ...no.countries], cities: [...yes.cities, ...no.cities], classes: [...yes.classes, ...no.classes], types: [] } : no,
      replace: !has(/\b(add|include|also|too|as well|plus|widen)\b/), minPriceUsd: usd(low ? num.priceMax : num.priceMin), maxPriceUsd: low ? undefined : usd(num.priceMax), minYieldPct: num.yieldMin, freeholdOnly: tenures && tenures.length === 1 ? tenures[0] === 'Freehold' : undefined,
    };
    return is('criteria', { delta });
  }
  const money_ = INTO_CURRENCY.exec(t);
  if (!list.length && !hasPlace && !hasClass && !named.length && !has(/\bcompare\b/) && (money_ || has(/\bcurrency\b/))) return is('currency', { to: CURRENCIES.find((c) => c === (money_ && curOf(money_[1]))) });
  if (has(/\b(request|get|ask(ing)? for|need|want|apply for|accept|sign|give me)\b.{0,20}\b(access|nda)\b|\bunlock\b/)) {
    const hidden = search(ctx.deals, { ...f, q: '' }).filter((p) => p.confidential);
    const here = !hasPlace && !hasClass ? ctx.propertyId : undefined;
    return is('access', { ids: one ? [one] : named.length ? named : here ? [here] : hidden.map((p) => p.id) });
  }
  const these = has(/\b(these|them|those|all|both|top)\b/) || !!limit;
  const chosen = named.length ? named : one ? [one] : these ? ctx.lastIds.slice(0, limit) : ctx.propertyId ? [ctx.propertyId] : ctx.lastIds.length === 1 ? ctx.lastIds : [];
  if (has(/\bunsave\b|\b(remove|delete|take|drop)\b.*\b(shortlist|saved|favou?rites)\b/)) return is('unsave', { ids: chosen });
  if (has(/^\s*(please |can you |could you )*(save|shortlist|bookmark)\s+\S/) || has(/\b(add|save|put|keep)\b.*\b(shortlist|favou?rites)\b/)) return is('save', { ids: !chosen.length && (hasPlace || hasClass) ? search(ctx.deals, f).map((p) => p.id) : chosen });
  const going = has(/\b(go|take|open|show|see|view|bring|navigate|where|find|back|display|get|read|download|print)\b/);
  if (!named.length && !hasPlace && !hasClass) {
    const page = (p: Intent['page']) => is('open', { page: p });
    if (has(/\b(my|our) (portfolio|holdings)\b|^\s*portfolio\s*$|\bwhat (do|did) (i|we) own\b/)) return page('portfolio');
    if (has(/\b(my|our) (documents?|files|ndas?|paperwork)\b|^\s*((open|show|go to|see|view)( me)?( the)? )?documents\s*\W*$/)) return page('documents');
    if (!has(/\b(send|make|submit|write|prepare)\b/) && has(/\b(my|our) (activity|enquir\w+|inquir\w+|messages|replies)\b|\blayla.{0,12}\b(repl|answer|respond)/)) return page('activity');
    if (has(/\b(show|open|go to|take me to|see|view|what('s| is| are)|where)\b.{0,14}\b(my|our) criteria\b/) && !has(/\b(fits?|match\w*|meets?|suits?)\b/)) return page('criteria');
    if (has(/\bdashboard\b|\b(home ?page|main page)\b|\bgo home\b/)) return page('dashboard');
    if (has(/\b(go|take|open|back)\b.*\b(investment )?portal\b/)) return page('portal');
  }
  if (going && has(/\b(memorandum|brochure|im|pdf)\b/)) return is('open', { page: 'memorandum', ids: one ? [one] : named });
  if (has(/\b(enquir\w*|inquir\w*|contact|speak (to|with)|talk (to|with)|call me|get in touch|arrange|viewing|site visit|message layla|ask layla|book)\b/)) return is('enquire', { ids: one ? [one] : named.slice(0, 1) });
  if (has(/\bcompare\b|\bversus\b|\bvs\b|side by side|difference between/)) return is('compare', { set: has(/shortlist|saved|favou?rites/) ? 'shortlist' : undefined, ids: named.length > 1 || !one ? named : [one], limit, filters: recognised || named.length ? f : ctx.previous, term: recognised ? 'new' : undefined });
  if (has(/what('?s| is| has)? ?(new|changed)\b|any (news|updates?)|my attention|\bupdates\b/)) return is('updates');
  const set: SetName | undefined = has(/shortlist|\bsaved\b|favou?rites/) ? 'shortlist' : has(/recently viewed|i('ve| have)? (viewed|looked at|seen)/) ? 'viewed' : has(/broker|layla('s)? (pick|match|recommend|suggest)|picked for me/) ? 'picks' : has(/recommend|suggest|for me\b|suits? me|suitable|my criteria|fits? me|match(es|ing)? me/) && !one ? 'recommended' : undefined;
  // "My shortlist" means the whole list, not the part that fits the last search
  if (set && !hasPlace && !hasClass && !hasNum && !tenures) base.filters = { ...EMPTY };
  if (one && (topic || !recognised)) return is('property', { ids: [one], topic });
  if (named.length && !recognised) return is('property', { ids: named, topic });
  // "Which of these…" looks at what is on screen
  if (has(/how many|number of/)) return is('count', { set });
  if (has(/\baverage\b|\btypical\b|\bmean\b/) && (topic === 'yield' || topic === 'price')) return is('average', { topic, set });
  if (metric && (has(/\b(which|what|who)\b/) || !METRIC_SORT[metric])) return is('best', { set });
  const odd = /\b(?:in|near|around)\s+(?!the\b|my\b|your\b|our\b|this\b|that\b|these\b|those\b|total\b|terms\b|order\b|detail\b|short\b|a\b|an\b|any\b|all\b|and\b|or\b)([a-z][a-z'-]{2,}(?: [a-z][a-z'-]{2,})?)/.exec(left);
  const trim = (w: string) => w.replace(/\s+(with|above|below|under|over|between|yielding|that|for|from|please|and|or|but)\b.*$/i, '').trim();
  // With a known place too, only a capitalised word is treated as a missed place
  const word = odd && trim(text.slice(odd.index + odd[0].length - odd[1].length, odd.index + odd[0].length));
  const unknownPlace = word && !named.length && (!hasPlace || (/\bin\s/.test(odd![0]) && /^\s*(or|and|,)/.test(t.slice(odd!.index + odd![0].length - odd![1].length + word.length)))) ? word : undefined;
  if (set || recognised || base.map || unknownPlace) return is('search', { set, unknownPlace });
  if (has(/^\s*(hi|hello|hey|help|thanks?|thank you|good (morning|afternoon|evening))\b|what can (you|i)|who are you|what are you|are you (a |an )?(real|human|person|bot|robot|ai)\b/)) return is('help');
  return is('unknown', { term: has(/\b(buy|invest|find|show|want|need|looking for|search)\b.*\b(something|somewhere|propert(y|ies)|asset|assets|building|buildings|investment|place|deal|one)\b/) ? 'find' : undefined });
}

/**
 * Reads a reply to a question the agent asked. A short answer such as a name completes the request.
 * A new request is left as it is.
 */
export function followUp(text: string, waiting: string | undefined, ctx: Context): string {
  if (!waiting) return text;
  if (!['property', 'unknown', 'search', 'currency'].includes(understand(text, ctx).kind) || /^\s*(no|never ?mind|cancel|stop|show|find|what|which|how)\b/i.test(text)) return text;
  const whole = complete(waiting, text);
  return answer(understand(whole, ctx), ctx).waiting ? text : whole;
}

/* ---------- step 2: answer ---------- */

const pct = (p: Property) => `${p.netYieldPct.toFixed(1)}%`;
const many = (n: number) => `${n} ${n === 1 ? 'property' : 'properties'}`;
const lower = (t: string) => t[0].toLowerCase() + t.slice(1);
const METRIC_TEXT: Record<Metric, { name: string; value: (p: Property) => number | null; show: (p: Property, c: Currency) => string; low?: boolean }> = {
  yield: { name: 'the highest net yield', value: (p) => p.netYieldPct, show: pct },
  priceLow: { name: 'the lowest asking price', value: priceUsd, show: (p, c) => money(priceUsd(p), c), low: true },
  priceHigh: { name: 'the highest asking price', value: priceUsd, show: (p, c) => money(priceUsd(p), c) },
  income: { name: 'the highest net income', value: incomeUsd, show: (p, c) => `${money(incomeUsd(p), c)} a year` },
  size: { name: 'the largest size', value: (p) => p.sizeSqm, show: (p) => `${p.sizeSqm!.toLocaleString('en-GB')} sq m` },
  lease: { name: 'the longest average lease', value: (p) => p.extra.averageLeaseYears, show: (p) => `${p.extra.averageLeaseYears} years` },
  occupancy: { name: 'the highest occupancy', value: (p) => p.extra.occupancyPct, show: (p) => `${p.extra.occupancyPct}%` },
};

/** The enquiry the assistant prepares. The client always checks it and presses Send. */
export function draftFor(c: Client, p: Property) {
  const f = fit(p, c.criteria);
  return `I am interested in ${p.name} in ${p.city}. It meets ${f.met} of our 5 criteria${f.missed.length ? ` (it misses ${f.missed.join(', ').toLowerCase()})` : ''}.${p.confidential && p.name.startsWith('Confidential') ? ' Please could you tell me the next step for access?' : ` Please could you tell me more about this point: ${lower(p.watchPoint)}?`} I would also like to arrange a call.`;
}

function poolOf(set: string | undefined, ctx: Context) {
  const by = (ids: string[]) => ids.map((id) => ctx.deals.find((p) => p.id === id)).filter((p): p is Property => !!p);
  return set === 'recommended' ? ctx.deals.filter((p) => { const x = fit(p, ctx.client.criteria); return x.full || x.near; }) : set === 'picks' ? by(ctx.picks) : set === 'shortlist' ? by(ctx.shortlist) : set === 'viewed' ? by(ctx.viewed) : ctx.deals;
}

/** When nothing matches, find the one limit that stands in the way. */
export function relax(deals: Property[], f: Filters): { label: string; count: number; filters: Filters }[] {
  const tries: [string, boolean, Partial<Filters>][] = [
    ['Remove the price limit', f.priceMin != null || f.priceMax != null, { priceMin: undefined, priceMax: undefined }],
    ['Remove the yield limit', f.yieldMin != null || f.yieldMax != null, { yieldMin: undefined, yieldMax: undefined, yieldOver: undefined }],
    ['Remove the tenure limit', f.tenures.length > 0, { tenures: [] }],
    ['Remove the size limit', f.sizeMin != null || f.sizeMax != null, { sizeMin: undefined, sizeMax: undefined }],
    ['Remove the income limit', f.incomeMin != null, { incomeMin: undefined }],
  ];
  return tries.filter(([, on]) => on).map(([label, , patch]) => { const filters = { ...f, ...patch }; return { label, filters, count: search(deals, filters).length }; }).filter((x) => x.count > 0);
}

const isLocked = (p: Property) => p.name.startsWith('Confidential');
const listed = (l: Property[]) => (l.length < 2 ? l[0]?.name ?? '' : `${l.slice(0, -1).map((p) => p.name).join(', ')} and ${l.at(-1)!.name}`);

function recommended(list: Property[], c: Client) {
  const full = list.filter((p) => fit(p, c.criteria).full).length, near = list.length - full;
  const says = (n: number) => (n === 1 ? '1 property' : `${n} properties`);
  if (!near) return `${says(full)} ${full === 1 ? 'meets' : 'meet'} all five of your criteria.`;
  if (!full) return `Nothing here meets all five of your criteria. ${says(near)} ${near === 1 ? 'misses' : 'miss'} only one.`;
  return `${says(full)} ${full === 1 ? 'meets' : 'meet'} all five of your criteria, and ${near} more ${near === 1 ? 'misses' : 'miss'} only one.`;
}

export function answer(i: Intent, ctx: Context): Reply {
  const cur = ctx.currency;
  const find = (id: string) => ctx.deals.find((p) => p.id === id);
  const say = (text: string, more: Partial<Reply> = {}): Reply => ({ text, ids: [], next: [], ...more });
  const open = (filters: Filters, set?: SetName, sort?: Sort, map?: boolean) => link(filters, { ...(set && { set }), ...(sort && sort !== 'yield' && { sort }), ...(map && { view: 'map' }) });
  const pool = poolOf(i.set, ctx);
  const gap = (l: Property[], k: Metric) => { const n = l.filter((p) => METRIC_TEXT[k].value(p) == null).length; return n ? ` ${many(n)} ${n === 1 ? 'does' : 'do'} not have this figure, so I left ${n === 1 ? 'it' : 'them'} out.` : ''; };

  switch (i.kind) {
    case 'search': {
      const f0 = i.filters;
      const placed = f0.regions.length + f0.countries.length + f0.cities.length > 0;
      if (i.unknownPlace && !placed) {
        const rest = { ...i.filters };
        return say(`I could not find “${i.unknownPlace.trim()}” in the portal, so I have not changed your search. I can look by region, country or city.`, { next: rest.classes.length ? [`${rest.classes[0] === IND ? 'Logistics' : rest.classes[0]} worldwide`, 'Show everything'] : ['Show all properties'] });
      }
      let list = sortBy(search(pool, i.filters), i.sort ?? 'yield');
      const total = list.length;
      let filters = i.filters;
      if (i.limit && total > i.limit) { list = list.slice(0, i.limit); filters = { ...filters, ids: list.map((p) => p.id) }; }
      const href = open(filters, i.set, i.sort, i.map);
      if (!total) {
        const near = relax(pool, i.filters);
        return say(`Nothing matches all of that${i.set ? ' in this list' : ''}.${near.length ? ` ${near.map((x) => `${x.label.replace('Remove', 'Without')} there ${x.count === 1 ? 'is' : 'are'} ${x.count}`).join('. ')}.` : ' Try a wider region or another asset class.'}`, { filters, set: i.set, href, next: near.length ? near.slice(0, 2).map((x) => x.label) : ['Show all properties'] });
      }
      const top = sortBy(list, i.sort && i.sort !== 'newest' ? i.sort : 'yield')[0];
      const lead = i.set === 'recommended' ? recommended(list, ctx.client) : i.set === 'shortlist' ? `You have ${many(total)} on your shortlist.` : i.set === 'picks' ? `Layla picked ${many(total)} for you.` : i.set === 'viewed' ? `You viewed ${many(total)} recently.` : `I found ${many(total)}${list.length < total ? ` and picked the top ${list.length}` : ''}.`;
      const tail = total > 1 ? (i.sort === 'priceLow' ? ` The lowest price is ${top.name} in ${top.city}, at ${money(priceUsd(top), cur)}.` : i.sort === 'size' && top.sizeSqm ? ` The largest is ${top.name} in ${top.city}, at ${top.sizeSqm.toLocaleString('en-GB')} sq m.` : ` The highest net yield is ${pct(sortBy(list, 'yield')[0])}, at ${sortBy(list, 'yield')[0].name} in ${sortBy(list, 'yield')[0].city}.`) : ` ${top.name} in ${top.city}: ${pct(top)} net yield, ${money(priceUsd(top), cur)}.`;
      const size = (i.filters.sizeMin != null || i.filters.sizeMax != null) ? gap(search(pool, { ...i.filters, sizeMin: undefined, sizeMax: undefined }), 'size') : '';
      const missed = i.unknownPlace ? ` I could not find “${i.unknownPlace}” in the portal.` : '';
      const cannot = i.ignored?.length ? ` I cannot filter by ${i.ignored.join(' or ')} yet, so please check that on each property.` : '';
      return say(lead + tail + size + missed + cannot, { ids: list.slice(0, 3).map((p) => p.id), filters, set: i.set, href, next: total > 1 ? ['Compare the top three', 'Which has the longest lease?', ...(i.filters.tenures.length || !list.some((p) => p.tenure === 'Leasehold') ? [] : ['Only freehold'])].slice(0, 3) : ['What should I check?', 'Send an enquiry about it'] });
    }
    case 'compare': {
      let list: Property[];
      if (i.set === 'shortlist') list = poolOf('shortlist', ctx);
      else if (i.ids.length > 1) list = i.ids.map(find).filter((p): p is Property => !!p);
      else if (i.ids.length === 1) list = [...new Set([i.ids[0], ...ctx.shortlist])].map(find).filter((p): p is Property => !!p);
      else if (i.term === 'new') list = sortBy(search(ctx.deals, i.filters), i.sort ?? 'yield');
      else list = toQuery(ctx.previous).size || ctx.previousSet ? sortBy(search(poolOf(ctx.previousSet, ctx), ctx.previous), i.sort ?? 'yield') : ctx.lastIds.map(find).filter((p): p is Property => !!p);
      const found = list.length;
      list = list.slice(0, Math.min(4, i.limit ?? (i.set || i.ids.length ? 4 : 3)));
      if (list.length < 2) return say(found === 1 ? `I only found ${list[0].name}, and a comparison needs at least two properties.` : toQuery(ctx.previous).size && !i.ids.length && i.term !== 'new' ? 'Your current search has no results to compare. Try a wider search first.' : 'Tell me which properties to compare. For example, name two of them, or ask for the highest-yielding ones in a region.', { waiting: 'Compare {}', ids: list.map((p) => p.id), next: ['Compare my shortlist', 'Compare the three highest-yielding office assets in the UK'] });
      const y = sortBy(list, 'yield')[0], long = [...list].filter((p) => p.extra.averageLeaseYears != null).sort((a, b) => b.extra.averageLeaseYears! - a.extra.averageLeaseYears!);
      const none = list.length - long.length;
      return say(`I have opened a comparison of ${list.length} properties. ${y.name} has the highest net yield, at ${pct(y)}.${long.length > 1 ? ` ${long[0].name} has the longest average lease, at ${long[0].extra.averageLeaseYears} years.` : ''}${none ? ` Lease length is not recorded for ${none === list.length ? 'any of them' : none}.` : ''} Worth checking at ${y.name}: ${lower(y.watchPoint)}.${i.limit && i.limit > 4 ? ' Four is the most I can compare at once.' : ''}`, { ids: list.map((p) => p.id), table: true, href: `/compare?ids=${list.map((p) => p.id).join(',')}`, next: [`Send an enquiry about ${y.name}`] });
    }
    case 'property': {
      const list = i.ids.map(find).filter((p): p is Property => !!p);
      const p = list[0];
      if (!p) return say('I could not find that property.', { next: ['Show all properties'] });
      if (list.length > 1) return say(`Here are ${list.map((x) => x.name).join(' and ')}.`, { ids: list.map((x) => x.id), next: [`Compare ${list.map((x) => x.name).join(' and ')}`] });
      const locked = p.name.startsWith('Confidential');
      const f = fit(p, ctx.client.criteria);
      const none = (x: string) => `${x} is not recorded for ${p.name}. Layla can ask the seller.`;
      const said: Record<Topic, string> = {
        price: `The asking price for ${p.name} is ${money(priceUsd(p), cur)}${p.currency !== cur ? ` (${p.currency} ${(p.askingPrice / 1e6).toLocaleString('en-GB')}m)` : ''}.${p.previousPrice ? ` It was reduced from ${money(p.previousPrice * USD_PER[p.currency], cur)}.` : ''}`,
        yield: `${p.name} has a net yield of ${pct(p)}: ${money(incomeUsd(p), cur)} net income a year, divided by the ${money(priceUsd(p), cur)} price.`,
        income: `${p.name} earns ${money(incomeUsd(p), cur)} net income a year.`,
        size: p.sizeSqm == null ? none('The size') : `${p.name} is ${p.sizeSqm.toLocaleString('en-GB')} square metres.`,
        tenure: `${p.name} is ${p.tenure.toLowerCase()}. ${GLOSSARY[p.tenure.toLowerCase()]}`,
        lease: p.extra.averageLeaseYears == null ? none('Lease length') : `Tenants at ${p.name} have ${p.extra.averageLeaseYears} years left on their leases, on average.`,
        occupancy: p.extra.occupancyPct == null ? none('Occupancy') : `${p.name} is ${p.extra.occupancyPct}% occupied.`,
        tenant: p.extra.largestTenantPct == null ? none('The largest tenant') : `The largest tenant at ${p.name} provides ${p.extra.largestTenantPct}% of the income. The tenant’s name is not in the record.`,
        risk: locked ? 'This is a private sale, so the points to check are shared once access is approved.' : `The main point to check at ${p.name}: ${lower(p.watchPoint)}. Your own advisers should still make full checks.`,
        fit: `${p.name} meets ${f.met} of your 5 criteria.${f.missed.length ? ` It misses: ${f.missed.join(', ').toLowerCase()}.` : ''}`,
        seller: `${p.actingFor}. The figures come from: ${lower(p.figuresFrom)}.`,
        documents: locked ? 'The documents for this private sale open once access is approved. You can request access on its page.' : `There is a sample investment memorandum for ${p.name}. You can download it as a PDF.`,
      };
      if (i.topic === 'documents') said.documents = locked ? 'The documents for this private sale open once access is approved.' : `There is a sample investment memorandum for ${p.name}.`;
      const text = i.topic ? said[i.topic] : `${p.name} is in ${p.city}, ${p.country}. ${p.highlight}. Asking ${money(priceUsd(p), cur)}, ${pct(p)} net yield, ${p.tenure.toLowerCase()}. It meets ${f.met} of your 5 criteria.`;
      return say(text, { ids: [p.id], href: i.topic || ctx.propertyId === p.id ? undefined : `/property/${p.id}`, next: [...(i.topic === 'documents' ? [locked ? 'Request access to it' : `Download the memorandum for ${p.name}`] : [i.topic === 'risk' ? 'Does it fit my criteria?' : 'What should I check?']), ...(ctx.shortlist.includes(p.id) || locked ? [] : [`Save ${p.name}`]), `Send an enquiry about ${locked ? 'it' : p.name}`] });
    }
    case 'best': case 'count': case 'average': {
      const list = search(pool, i.filters);
      const href = toQuery(i.filters).size || i.set ? open(i.filters, i.set) : undefined;
      const shared = { filters: i.filters, set: i.set, href };
      if (!list.length) return answer({ ...i, kind: 'search' }, ctx);
      if (i.kind === 'count') return say(`There ${list.length === 1 ? 'is' : 'are'} ${many(list.length)}${toQuery(i.filters).size ? ' matching that' : ' live in the portal'}.`, { ...shared, ids: sortBy(list, 'yield').slice(0, 3).map((p) => p.id), next: ['Which has the highest yield?', 'What is the average yield?'] });
      if (i.kind === 'average') {
        const avg = i.topic === 'price' ? money(list.reduce((n, p) => n + priceUsd(p), 0) / list.length, cur) : `${(list.reduce((n, p) => n + p.netYieldPct, 0) / list.length).toFixed(1)}%`;
        return say(`The average ${i.topic === 'price' ? 'asking price' : 'net yield'} is ${avg}, across ${many(list.length)}${toQuery(i.filters).size ? ' matching your search' : ' in the portal'}. Each property counts equally, and this is sample data.`, { ...shared, next: ['Which has the highest yield?'] });
      }
      const m = METRIC_TEXT[i.metric ?? 'yield'];
      const ranked = list.filter((p) => m.value(p) != null).sort((a, b) => (m.low ? 1 : -1) * (m.value(a)! - m.value(b)!));
      if (!ranked.length) return say(`That figure is not recorded for any of ${list.length === 1 ? 'it' : `these ${list.length} properties`}. Layla can ask the sellers.`, { ...shared, next: ['Which has the highest yield?'] });
      const best = ranked[0], ties = ranked.filter((p) => m.value(p) === m.value(best));
      return say(`${ties.slice(0, 3).map((p) => `${p.name} in ${p.city}`).join(' and ')} ${ties.length > 1 ? 'share' : 'has'} ${m.name}, at ${m.show(best, cur)}.${!ties[1] && ranked[1] ? ` Next is ${ranked[1].name}, at ${m.show(ranked[1], cur)}.` : ''}${gap(list, i.metric ?? 'yield')}`, { ...shared, ids: ranked.slice(0, 3).map((p) => p.id), next: ['Compare the top three', `What should I check at ${best.name}?`].filter((x) => !(x.startsWith('Compare') && list.length < 2) && !x.includes('Confidential')) });
    }
    case 'enquire': {
      const p = i.ids[0] ? find(i.ids[0]) : ctx.lastIds.length === 1 ? find(ctx.lastIds[0]) : undefined;
      return say(p ? `I have prepared an enquiry about ${p.name}. Please check it, then press Send. Nothing goes to Layla until you do.` : 'I have opened a message to Layla. Write what you need, then press Send.', { enquire: { propertyId: p?.id }, ids: p ? [p.id] : [] });
    }
    case 'updates': {
      const u = ctx.updates;
      return say(u.length ? `${u.length} ${u.length === 1 ? 'thing needs' : 'things need'} your attention:\n${u.slice(0, 4).map((x) => `• ${x.title}`).join('\n')}${u.length > 4 ? `\n…and ${u.length - 4} more.` : ''}` : 'You are up to date. Nothing has changed since you last looked.', { href: u.length ? '/dashboard' : undefined, ids: [...new Set(u.map((x) => x.propertyId))].filter((x): x is string => !!x && !!find(x)).slice(0, 2), next: ['What do you recommend for me?'] });
    }
    case 'explain': return say(GLOSSARY[i.term ?? ''] ?? 'I do not have an explanation for that yet. Layla can help.', { next: ['What do you recommend for me?'] });
    case 'advice': {
      const p = i.ids[0] ? find(i.ids[0]) : undefined;
      const f = p && fit(p, ctx.client.criteria);
      return say(`I cannot tell you what to buy or how prices will move.${p && f ? ` I can tell you that ${p.name} meets ${f.met} of your 5 criteria, at a ${pct(p)} net yield.${p.name.startsWith('Confidential') ? '' : ` The main point to check: ${lower(p.watchPoint)}.`}` : ' I can show you what fits your criteria and what to check.'} Layla can advise you properly.`, { ids: p ? [p.id] : [], next: [p ? 'Send an enquiry about it' : 'Contact Layla', 'What do you recommend for me?'] });
    }
    case 'open': {
      if (i.page === 'memorandum') {
        const p = i.ids[0] ? find(i.ids[0]) : undefined;
        if (!p) return say('Which property’s memorandum would you like? Name it, or open its page first.', { waiting: 'Download the memorandum for {}', next: ['Show my documents'] });
        if (isLocked(p)) return answer({ ...i, kind: 'access' }, ctx);
        return say(`The sample investment memorandum for ${p.name} is downloading as a PDF, with its photos.`, { ids: [p.id], download: p.id, next: ['What should I check?', `Send an enquiry about ${p.name}`] });
      }
      const own = ctx.client.portfolio, worth = own.reduce((n, h) => n + h.valueUsd, 0);
      const text: Record<string, string> = {
        dashboard: 'Here is your dashboard.', portal: 'Here is the investment portal.', documents: 'Here are your documents.', activity: 'Here are your enquiries and Layla’s replies.', criteria: 'Here are your criteria. Tell me what to change, or press Edit.',
        portfolio: own.length ? `Here is your portfolio: ${many(own.length)} worth ${money(worth, cur)} in total.` : 'Here is your portfolio. No holdings have been added yet.',
      };
      const page = i.page ?? 'dashboard';
      return say(text[page], { href: page === 'portal' ? '/portal' : page === 'dashboard' ? '/dashboard' : page === 'portfolio' ? '/portfolio' : `/dashboard?open=${page}`, next: page === 'criteria' ? ['Edit my criteria'] : ['What’s new?'] });
    }
    case 'save': case 'unsave': {
      const adding = i.kind === 'save';
      const list = i.ids.map(find).filter((p): p is Property => !!p);
      if (!list.length) return say(`Which property should I ${adding ? 'save' : 'remove'}? Name it, or open its page first.`, { waiting: adding ? 'Save {}' : 'Remove {} from my shortlist', next: ['Show my shortlist'] });
      if (list.length > 4) return say(`That covers ${many(list.length)}. Please name the ones you want, up to four at a time.`, { ids: list.slice(0, 3).map((p) => p.id) });
      const todo = list.filter((p) => ctx.shortlist.includes(p.id) !== adding);
      if (!todo.length) return say(`${listed(list)} ${list.length > 1 ? 'are' : 'is'} ${adding ? 'already' : 'not'} on your shortlist.`, { ids: list.map((p) => p.id), next: ['Show my shortlist'] });
      const total = ctx.shortlist.length + (adding ? todo.length : -todo.length);
      return say(`Done. I have ${adding ? 'added' : 'removed'} ${listed(todo)} ${adding ? 'to' : 'from'} your shortlist, which now has ${many(total)}.`, { ids: todo.map((p) => p.id), act: { type: i.kind, ids: todo.map((p) => p.id) }, next: total > 1 ? ['Compare my shortlist', 'Show my shortlist'] : ['Show my shortlist'] });
    }
    case 'currency': {
      if (!i.to) return say('I can show prices in US dollars, euros, pounds or UAE dirhams. Which would you like?', { waiting: 'Show prices in {}', next: ['Show prices in USD', 'Show prices in EUR', 'Show prices in GBP', 'Show prices in AED'].filter((x) => !x.endsWith(cur)) });
      if (i.to === cur) return say(`Prices are already in ${cur}.`);
      return say(`Done. Prices now show in ${i.to}. Conversions use fixed sample rates.`, { act: { type: 'currency', to: i.to } });
    }
    case 'access': {
      const list = i.ids.map(find).filter((p): p is Property => !!p);
      const p = list[0];
      if (!p) return say('I could not find a confidential property like that.', { next: ['Show confidential properties'] });
      if (list.length > 1) return say('Which one would you like access to? Tell me its city, or open its page.', { waiting: 'Request access to {}', ids: list.slice(0, 4).map((x) => x.id) });
      const state = ctx.access?.[p.id];
      if (!p.confidential || state === 'approved') return say(`${p.name} is already open to you. You do not need to request access.`, { ids: [p.id], next: [`Download the memorandum for ${p.name}`] });
      if (state === 'requested') return say('You have already asked for access to this one. Layla will let you know on your dashboard.', { ids: [p.id] });
      return say(`${p.name} in ${p.city} is a private sale. To see the details, you accept a confidentiality agreement (NDA) and Layla approves your request. Nothing is sent until you press the button.`, { ids: [p.id], confirm: { type: 'access', id: p.id } });
    }
    case 'criteria': {
      const old = ctx.client.criteria;
      const next = i.delta && applyDelta(old, i.delta, ctx.deals);
      const rows = next ? changesBetween(old, next, cur) : [];
      if (!next || !rows.length) return say('I have opened your criteria. Change what you need, then press Save.', { editCriteria: true });
      const wrong = criteriaProblem(next);
      if (wrong) return say(`${wrong} I have not changed anything.`, { next: ['Edit my criteria'] });
      const count = (c: Criteria) => ctx.deals.filter((p) => fit(p, c).full).length;
      return say(`Please check this change before I save it. ${many(count(next))} would meet all of your criteria, compared with ${count(old)} now.`, { confirm: { type: 'criteria', next, rows } });
    }
    case 'clear': return say(`I have cleared your search. All ${ctx.deals.length} properties are showing.`, { filters: { ...EMPTY }, href: '/portal' });
    case 'how': { const h = CLIENT_HOW.find((x) => x.key === i.how); return h ? say(h.text, { next: h.next ? [h.next] : [] }) : say('Press ? at the top to see what each section does. Layla can also help.'); }
    case 'help': return say('I am Atlas, an AI agent. I can find, compare and explain properties, save them to your shortlist, open any page, change your currency or criteria, and prepare an enquiry. What would you like?', { next: [EXAMPLES[0], 'Show my documents', 'Edit my criteria'] });
    default: if (i.term === 'find') return say('What kind of property are you looking for, and where?', { waiting: 'Show me {}', next: ['Hotels in the Middle East', 'Offices in Europe', 'What do you recommend for me?'] });
      return say('Sorry, I did not understand that. Would you like to find a property, open your documents or contact Layla?', { next: [EXAMPLES[0], 'What do you recommend for me?', 'Contact Layla'] });
  }
}

/** The brief's own example questions. */
export const EXAMPLES = [
  'Show me all logistics assets in Europe yielding above 6.5%',
  'What hotels are available in the Middle East below AED 500 million?',
  'Compare the three highest-yielding office assets in the UK',
  'Show me income-producing logistics investments in Europe between €50m and €150m, above 6%, excluding leasehold',
];

/* ---------- Claude as the interpreter ---------- */

/** What Claude returns. It names filters and a kind of request. It never sees prices or writes the answer. */
export interface ModelIntent {
  kind: Kind; change: 'new' | 'replace' | 'add';
  regions: string[]; countries: string[]; cities: string[]; classes: string[]; types: string[]; tenures: string[]; propertyIds: string[];
  priceMin: number | null; priceMax: number | null; currency: string | null; yieldMin: number | null; yieldMax: number | null; yieldAbove: boolean; incomeMin: number | null; sizeMin: number | null; sizeMax: number | null;
  clear: string[]; sort: string | null; limit: number | null; topic: string | null; metric: string | null; set: string | null; term: string | null; unknownPlace: string | null; map: boolean; ignored: string[]; page: string | null; how?: string | null;
}

/** Checks every value against the portal's own lists, so a wrong or made-up value is dropped. Returns null if unusable. */
export function fromModel(m: ModelIntent, ctx: Context): Intent | null {
  if (!m || !KINDS.includes(m.kind)) return null;
  const up = parentsOf(ctx.deals);
  const keep = (l: unknown, ok: string[]) => {
    // The model may change capitals, so compare without them and keep the portal's spelling
    const same = (x: unknown) => (typeof x === 'string' ? ok.find((o) => o.toLowerCase() === x.toLowerCase()) : undefined);
    return Array.isArray(l) ? [...new Set(l.map(same).filter((x) => x !== undefined))] : [];
  };
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined);
  const oneOf = <T extends string>(x: unknown, ok: readonly T[]) => (typeof x === 'string' ? ok.find((o) => o.toLowerCase() === x.toLowerCase()) : undefined);
  const g = { regions: keep(m.regions, REGIONS), countries: keep(m.countries, Object.keys(up.country)), cities: keep(m.cities, Object.keys(up.city)), classes: keep(m.classes, CLASSES), types: keep(m.types, Object.keys(up.type)), tenures: keep(m.tenures, ['Freehold', 'Leasehold']) };
  const f: Filters = m.change === 'new' ? { ...EMPTY } : { ...ctx.previous };
  const add = m.change === 'add';
  const merge = (keys: ('regions' | 'countries' | 'cities' | 'classes' | 'types' | 'tenures')[]) => { if (keys.some((k) => g[k].length)) for (const k of keys) f[k] = add ? [...new Set([...f[k], ...g[k]])] : g[k]; };
  const clear = Array.isArray(m.clear) ? m.clear : [];
  if (clear.includes('location')) Object.assign(f, { regions: [], countries: [], cities: [] });
  if (clear.includes('asset')) Object.assign(f, { classes: [], types: [] });
  if (clear.includes('tenure')) f.tenures = [];
  if (clear.includes('price')) Object.assign(f, { priceMin: undefined, priceMax: undefined });
  if (clear.includes('yield')) Object.assign(f, { yieldMin: undefined, yieldMax: undefined, yieldOver: undefined });
  merge(['regions', 'countries', 'cities']); merge(['classes', 'types']); merge(['tenures']);
  const p = [n(m.priceMin), n(m.priceMax)], y = [n(m.yieldMin), n(m.yieldMax)], s = [n(m.sizeMin), n(m.sizeMax)], inc = n(m.incomeMin);
  if (p[0] != null || p[1] != null) [f.priceMin, f.priceMax] = p;
  if (inc != null) f.incomeMin = inc;
  if (p[0] != null || p[1] != null || inc != null) f.priceCur = oneOf(m.currency, ['USD', 'EUR', 'GBP', 'AED'] as const) ?? ctx.currency;
  if (y[0] != null || y[1] != null) { [f.yieldMin, f.yieldMax] = y; f.yieldOver = (y[0] != null && m.yieldAbove === true) || undefined; }
  if (s[0] != null || s[1] != null) [f.sizeMin, f.sizeMax] = s;
  const ids = keep(m.propertyIds, ctx.deals.map((x) => x.id));
  if (m.kind === 'property' && !ids.length) return null;
  const limit = n(m.limit);
  const page = oneOf(m.page, PAGES);
  if (m.kind === 'open' && !page) return null;
  const how = oneOf(m.how, CLIENT_HOW.map((h) => h.key));
  if (m.kind === 'how' && !how) return null;
  return {
    kind: m.kind, filters: m.kind === 'clear' ? { ...EMPTY } : f, ids, sort: oneOf(m.sort, Object.keys(SORTS) as Sort[]), limit: limit ? Math.min(10, Math.max(1, Math.round(limit))) : undefined, topic: oneOf(m.topic, TOPICS), metric: oneOf(m.metric, METRICS), set: oneOf(m.set, SET_NAMES), map: m.map === true || undefined, page, to: m.kind === 'currency' ? oneOf(m.currency, CURRENCIES) : undefined,
    term: m.kind === 'compare' ? (m.change === 'new' && !ids.length ? 'new' : undefined) : m.term && m.term in GLOSSARY ? m.term : undefined, unknownPlace: typeof m.unknownPlace === 'string' && m.unknownPlace.trim() ? m.unknownPlace.slice(0, 40) : undefined,
    how, ignored: Array.isArray(m.ignored) && m.ignored.length ? m.ignored.filter((x) => typeof x === 'string').map((x) => x.slice(0, 40)).slice(0, 3) : undefined,
  };
}
