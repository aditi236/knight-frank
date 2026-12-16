/** Small helpers for requests that were spoken: the agent's name at the start, and names that were heard slightly wrong. */

/** "Hey Atlas, show me hotels" becomes "show me hotels". A name on its own is a greeting. */
export function called(text: string): string {
  const rest = text.trim().replace(/^(?:(?:hey|hi|hello|ok|okay)[\s,]+)?(?:atlas|beacon)\b[\s,.!?:]*/i, '').trim();
  return rest || (text.trim() ? 'hello' : '');
}

/** How many letters must change to turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** "Sarah" is close to "Sara". Short words must match exactly, so ordinary words are not taken for names. */
export const soundsLike = (said: string, name: string) => said === name || (name.length >= 4 && said[0] === name[0] && said.length >= 4 && distance(said, name) <= (name.length >= 7 ? 2 : 1));

/** Puts a short answer into the question the agent asked: "Save {}" and "Hotel Miradouro" become "Save Hotel Miradouro". */
export const complete = (waiting: string, text: string) => waiting.replace('{}', text.trim().replace(/[.!?]+$/, '').replace(/^(?:it's|its|it is|for|about|the one called)\s+/i, ''));
