/** A small PDF writer: text, boxes, outlines and JPEG photos on A4 pages. Positions are in points from the top left. */
import { BOLD, REGULAR, SERIF } from './pdfWidths.ts';

export const A4 = { w: 595, h: 842 };
export type Font = 'regular' | 'bold' | 'serif';
export interface Jpeg { bytes: Uint8Array; w: number; h: number }
const FONTS: Record<Font, { id: string; base: string; widths: number[] }> = {
  regular: { id: 'F1', base: 'Helvetica', widths: REGULAR }, bold: { id: 'F2', base: 'Helvetica-Bold', widths: BOLD }, serif: { id: 'F3', base: 'Times-Roman', widths: SERIF },
};

/** The built-in PDF fonts use the Windows-1252 letters. Anything else loses its accent or becomes "?". */
const EXTRA: Record<string, number> = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 };
const codes = (text: string): number[] => [...text].flatMap((c) => {
  const n = c.codePointAt(0)!;
  if ((n >= 32 && n < 127) || (n >= 160 && n < 256)) return [n];
  if (EXTRA[c]) return [EXTRA[c]];
  const plain = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return plain !== c && plain ? codes(plain) : [/\s/.test(c) ? 32 : 63];
});
export const widthOf = (text: string, size: number, font: Font = 'regular') => codes(text).reduce((n, c) => n + (FONTS[font].widths[c - 32] ?? 0), 0) * size / 1000;

export function wrap(text: string, width: number, size: number, font: Font = 'regular'): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && widthOf(next, size, font) > width) { lines.push(line); line = word; } else line = next;
  }
  return line ? [...lines, line] : lines;
}

const colour = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
const n = (x: number) => Number(x.toFixed(2)).toString();
const latin = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
const escape = (text: string) => codes(text).map((c) => (c === 40 || c === 41 || c === 92 ? `\\${String.fromCharCode(c)}` : c > 126 ? `\\${c.toString(8).padStart(3, '0')}` : String.fromCharCode(c))).join('');

export class Pdf {
  private pages: string[][] = [];
  private photos: Jpeg[] = [];
  private put(s: string) { this.pages.at(-1)!.push(s); }

  page() { this.pages.push([]); }
  get count() { return this.pages.length; }
  /** Adds something to every page once the number of pages is known. */
  each(draw: (page: number, of: number) => void) {
    const all = this.pages;
    all.forEach((p, i) => { this.pages = [p]; draw(i + 1, all.length); });
    this.pages = all;
  }
  box(x: number, y: number, w: number, h: number, hex: string) { this.put(`${colour(hex)} rg ${n(x)} ${n(A4.h - y - h)} ${n(w)} ${n(h)} re f`); }
  /** y is the line the letters stand on. */
  text(text: string, x: number, y: number, size: number, hex: string, font: Font = 'regular') { this.put(`BT ${colour(hex)} rg /${FONTS[font].id} ${size} Tf ${n(x)} ${n(A4.h - y)} Td (${escape(text)}) Tj ET`); }
  photo(p: Jpeg, x: number, y: number, w: number, h: number) {
    let i = this.photos.indexOf(p);
    if (i < 0) i = this.photos.push(p) - 1;
    this.put(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(A4.h - y - h)} cm /P${i} Do Q`);
  }
  /** An SVG outline that uses only the capital letters M, L, H, V, C and Z. */
  outline(d: string, x: number, y: number, scale: number, hex: string) {
    const at = (a: number, b: number) => `${n(x + a * scale)} ${n(A4.h - y - b * scale)}`;
    const out: string[] = [];
    let cx = 0, cy = 0;
    for (const [, c, rest] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
      const v = (rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);
      if (c === 'Z') out.push('h');
      else if (c === 'H') for (const a of v) out.push(`${at(cx = a, cy)} l`);
      else if (c === 'V') for (const b of v) out.push(`${at(cx, cy = b)} l`);
      else if (c === 'C') for (let i = 0; i < v.length; i += 6) { out.push(`${at(v[i], v[i + 1])} ${at(v[i + 2], v[i + 3])} ${at(v[i + 4], v[i + 5])} c`); cx = v[i + 4]; cy = v[i + 5]; }
      else for (let i = 0; i < v.length; i += 2) { out.push(`${at(v[i], v[i + 1])} ${c === 'M' && !i ? 'm' : 'l'}`); cx = v[i]; cy = v[i + 1]; }
    }
    this.put(`${colour(hex)} rg ${out.join(' ')} f`);
  }

  bytes(title: string): Uint8Array<ArrayBuffer> {
    const parts: Uint8Array[] = [], starts: number[] = [];
    let length = 0;
    const add = (b: Uint8Array | string) => { const x = typeof b === 'string' ? latin(b) : b; parts.push(x); length += x.length; };
    const object = (...body: (Uint8Array | string)[]) => { starts.push(length); add(`${starts.length} 0 obj\n`); body.forEach(add); add('\nendobj\n'); };
    // Objects in order: catalogue, page list, details, three fonts, the photos, then a page and its content for each page
    const fonts = Object.values(FONTS), photo0 = 4 + fonts.length, page0 = photo0 + this.photos.length;
    add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    object('<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) /ViewerPreferences << /DisplayDocTitle true >> >>');
    object(`<< /Type /Pages /Count ${this.pages.length} /Kids [${this.pages.map((_, i) => `${page0 + i * 2} 0 R`).join(' ')}] >>`);
    object(`<< /Title (${escape(title)}) >>`);
    for (const f of fonts) object(`<< /Type /Font /Subtype /Type1 /BaseFont /${f.base} /Encoding /WinAnsiEncoding >>`);
    for (const p of this.photos) object(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`, p.bytes, '\nendstream');
    const uses = `<< /Font << ${fonts.map((f, i) => `/${f.id} ${4 + i} 0 R`).join(' ')} >> /XObject << ${this.photos.map((_, i) => `/P${i} ${photo0 + i} 0 R`).join(' ')} >> >>`;
    this.pages.forEach((p, i) => {
      const body = p.join('\n');
      object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources ${uses} /Contents ${page0 + i * 2 + 1} 0 R >>`);
      object(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
    });
    const table = length;
    add(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${starts.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
    const all = new Uint8Array(length);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    return all;
  }
}
