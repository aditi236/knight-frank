'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLIENT, STAFF } from '../lib/guide.ts';

/** The marked parts of the page that can be seen now. The same mark may appear twice, so take the visible one. */
const find = (key: string) => [...document.querySelectorAll<HTMLElement>(`[data-guide="${key}"]`)].find((e) => e.getClientRects().length > 0);

/** A small box that lists each section in a few words and points to the one you choose. */
export function Guide({ side, focus, onClose }: { side: 'client' | 'staff'; focus: boolean; onClose: () => void }) {
  const all = side === 'client' ? CLIENT : STAFF;
  const [shown, setShown] = useState<string[]>([]);
  const [at, setAt] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const steps = all.flatMap((g) => g.steps).filter((x) => shown.includes(x.key));
  const i = steps.findIndex((x) => x.key === at);

  // The list follows the page, for example when Layla changes tab
  useEffect(() => {
    const look = () => setShown((old) => { const now = all.flatMap((g) => g.steps).map((x) => x.key).filter(find); return now.join() === old.join() ? old : now; });
    look();
    const watch = new MutationObserver(look);
    watch.observe(document.querySelector('main')!, { childList: true, subtree: true });
    addEventListener('resize', look);
    return () => { watch.disconnect(); removeEventListener('resize', look); };
  }, [all]);

  useEffect(() => { if (focus) title.current?.focus(); }, [focus]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);

  useEffect(() => {
    const el = at && find(at);
    if (!el) return;
    el.setAttribute('data-pointed', '');
    if (!el.closest('header.top')) el.scrollIntoView({ block: 'start' });
    const row = list.current?.querySelector<HTMLElement>('[aria-current]');
    if (row && list.current) list.current.scrollTop = row.offsetTop - list.current.clientHeight / 3;
    return () => el.removeAttribute('data-pointed');
  }, [at, shown]);

  const move = useCallback((n: number) => setAt(steps[n]?.key), [steps]);
  return (
    <aside className="guide noprint" aria-label="Help guide">
      <header className="dark"><div><h2 ref={title} tabIndex={-1}>What each section does</h2><small>Press one and I will point to it. Press ? at the top to see this again.</small></div><button className="close" aria-label="Close the guide" onClick={onClose}>×</button></header>
      <div className="guidelist" ref={list}>
        {all.map((g) => {
          const rows = g.steps.filter((x) => shown.includes(x.key));
          return rows.length > 0 && <section key={g.title}><h3>{g.title}</h3><ul>{rows.map((x) => <li key={x.key}><button aria-current={x.key === at ? 'step' : undefined} onClick={() => setAt(x.key)}><b>{x.title}</b><span>{x.text}</span></button></li>)}</ul></section>;
        })}
      </div>
      <footer>
        <span className="small grey" aria-live="polite">{i < 0 ? `${steps.length} sections` : `${i + 1} of ${steps.length}: ${steps[i].title}`}</span>
        {i > 0 && <button className="btn plain" onClick={() => move(i - 1)}>Back</button>}
        {i < steps.length - 1 ? <button className="btn" onClick={() => move(i + 1)}>{i < 0 ? 'Show me around' : 'Next'}</button> : <button className="btn" onClick={onClose}>Done</button>}
      </footer>
    </aside>
  );
}
