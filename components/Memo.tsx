'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { STAFF } from '../data/clients.ts';
import { fileName, memorandum, photoSpaces } from '../lib/memorandum.ts';
import type { Jpeg } from '../lib/pdf.ts';
import { today, useStore } from '../lib/store.tsx';
import { Icon } from './Icon.tsx';
import { photo } from './ui.tsx';

const MemoContext = createContext<{ download: (propertyId: string) => void; busy: boolean }>({ download: () => {}, busy: false });
export const useMemorandum = () => useContext(MemoContext);

/** Reads a photo and crops it to fill its space, as the pages do. One retry covers a brief network fault. */
async function load(id: string, space: { w: number; h: number }, again = true): Promise<Jpeg | null> {
  try {
    const res = await fetch(photo(id, 1400), { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(String(res.status));
    const img = await createImageBitmap(await res.blob());
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(space.w * 2.4); canvas.height = Math.round(space.h * 2.4);
    const k = Math.max(canvas.width / img.width, canvas.height / img.height), w = img.width * k, h = img.height * k;
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob && { bytes: new Uint8Array(await blob.arrayBuffer()), w: canvas.width, h: canvas.height };
  } catch { return again ? load(id, space, false) : null; }
}

/** Builds the memorandum in the browser and saves it as a PDF. The client stays on the page they are on. */
export function MemoProvider({ children }: { children: ReactNode }) {
  const s = useStore();
  const [note, setNote] = useState<{ text: string; state: 'busy' | 'done' | 'bad' } | null>(null);
  const working = useRef(false);
  useEffect(() => { if (!note || note.state === 'busy') return; const t = setTimeout(() => setNote(null), note.state === 'done' ? 6000 : 12000); return () => clearTimeout(t); }, [note]);

  const download = useCallback(async (id: string) => {
    const p = s.deals.find((x) => x.id === id), me = s.client;
    if (!p || !me || working.current) return;
    if (p.confidential && !s.access.some((a) => a.clientId === me.id && a.propertyId === id && a.status === 'approved')) return setNote({ text: 'This memorandum opens once Layla approves your access.', state: 'bad' });
    working.current = true;
    setNote({ text: `Preparing the memorandum for ${p.name}…`, state: 'busy' });
    try {
      const spaces = photoSpaces(p.images.length);
      const photos = await Promise.all(p.images.map((x, i) => load(x, spaces[i])));
      const missing = photos.filter((x) => !x).length;
      // A missing photo changes the layout, so the others are cropped again to their new spaces
      const kept = p.images.filter((_, i) => photos[i]), again = photoSpaces(kept.length);
      const ready = missing ? (await Promise.all(kept.map((x, i) => load(x, again[i])))).filter((x) => !!x) : photos.filter((x) => !!x);
      const url = URL.createObjectURL(new Blob([memorandum(p, s.deals, s.currency, ready, { organisation: me.organisation, adviser: STAFF.name, on: today() })], { type: 'application/pdf' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: fileName(p) });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      s.openMemo(p);
      setNote(missing ? { text: `Downloaded, but ${missing === 1 ? 'one photo' : `${missing} photos`} could not be loaded. Check your connection and download it again.`, state: 'bad' } : { text: `Downloaded: ${fileName(p)}`, state: 'done' });
    } catch { setNote({ text: 'The memorandum could not be made. Please try again.', state: 'bad' }); }
    working.current = false;
  }, [s]);

  return (
    <MemoContext.Provider value={{ download, busy: note?.state === 'busy' }}>
      {children}
      <div className="notice-area noprint" role="status">{note && <p className={`notice ${note.state}`}><Icon name={note.state === 'done' ? 'check' : note.state === 'bad' ? 'eye' : 'download'} size={20} /><span>{note.text}</span></p>}</div>
    </MemoContext.Provider>
  );
}
