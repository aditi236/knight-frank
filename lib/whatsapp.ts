/**
 * The WhatsApp pipeline: an adviser messages the agent, the agent picks out client details,
 * and they are added to that client's record. Staff only. Nothing here may create a client update.
 */
import type { Criteria, WaDetail, WaMessage } from './types.ts';

/** The message cut into pieces, with the words the agent used marked. */
export function marked(m: WaMessage): { text: string; used: boolean }[] {
  const spots = m.details.map((d) => ({ from: m.text.indexOf(d.words), words: d.words })).filter((x) => x.from >= 0).sort((a, b) => a.from - b.from);
  const out: { text: string; used: boolean }[] = [];
  let at = 0;
  for (const { from, words } of spots) {
    if (from < at) continue;
    if (from > at) out.push({ text: m.text.slice(at, from), used: false });
    out.push({ text: words, used: true });
    at = from + words.length;
  }
  if (at < m.text.length) out.push({ text: m.text.slice(at), used: false });
  return out;
}

/** Regions are added to what the client has now, so a newer change is not lost. */
export const withPatch = (c: Criteria, patch: Partial<Criteria>): Criteria => ({ ...c, ...patch, regions: [...new Set([...c.regions, ...(patch.regions ?? [])])] });

/** What the agent has added to one client's record, newest first. */
export const detailsFor = (all: WaMessage[], clientId: string): (WaDetail & { at: string })[] =>
  all.filter((m) => m.added && m.clientId === clientId).sort((a, b) => b.at.localeCompare(a.at)).flatMap((m) => m.details.filter((d) => !d.removed).map((d) => ({ ...d, at: m.at })));

export const toReview = (all: WaMessage[], clientId: string) => detailsFor(all, clientId).filter((d) => d.patch && !d.decided);
