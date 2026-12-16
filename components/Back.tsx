'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type MouseEvent } from 'react';
import { useStore } from '../lib/store.tsx';

/**
 * The pages a client came through, oldest first, so every Back link returns to where they really were.
 * It lasts as long as the browser tab. My dashboard always starts a new trail.
 */
const KEY = 'kf-trail';
let wentBack = false;
const read = (): string[] => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
const write = (t: string[]) => sessionStorage.setItem(KEY, JSON.stringify(t.slice(-20)));
const pathOf = (url: string) => url.split('?')[0];
const here = () => window.location.pathname + window.location.search;

/** Remembers the page just before leaving it, with its filters or open pop-up. */
export function keepPlace() {
  wentBack = false;
  const t = read();
  if (t.length && pathOf(t.at(-1)!) === window.location.pathname) write([...t.slice(0, -1), here()]);
}
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => { wentBack = true; });
  document.addEventListener('click', keepPlace, true);
}

/** Adds a page to the trail. Calling it twice for the same page changes nothing. */
export function arrive(path: string) {
  const t = read();
  const url = window.location.pathname === path ? here() : path;
  const before = wentBack ? t.map(pathOf).lastIndexOf(path) : -1;
  if (path === '/dashboard') write([url]);
  else if (t.length && pathOf(t.at(-1)!) === path) write([...t.slice(0, -1), url]);
  else write(before >= 0 ? [...t.slice(0, before), url] : [...t, url]);
  wentBack = false;
}

const newTab = (e: MouseEvent) => e.ctrlKey || e.metaKey || e.shiftKey;
/** The main tabs start again from that page. */
export const startAt = (href: string) => (e: MouseEvent) => { if (!newTab(e)) write([href]); };

/** "Back to" the page the client came from. Without one it uses the fallback, or shows nothing. */
export function BackLink({ fallback }: { fallback?: string }) {
  const path = usePathname();
  const { deals } = useStore();
  const [to, setTo] = useState<string>();
  useEffect(() => { arrive(path); setTo(read().at(-2) ?? fallback); }, [path, fallback]);
  if (!to) return null;
  const p = pathOf(to);
  const name = p === '/dashboard' ? 'my dashboard' : p === '/portfolio' ? 'my portfolio' : p === '/compare' ? 'the comparison'
    : p === '/portal' ? (to.includes('set=recommended') ? 'my recommendations' : to.includes('?') ? 'your search' : 'the investment portal')
      : deals.find((d) => p === `/property/${d.id}`)?.name ?? 'the property';
  return <Link className="backlink noprint" href={to} onClick={(e) => { if (!newTab(e)) write(read().slice(0, -1)); }}><span aria-hidden="true">‹</span> Back to {name}</Link>;
}
