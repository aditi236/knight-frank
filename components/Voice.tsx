'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.tsx';

/**
 * Speech to text with the browser's own speech service. The portal receives only the words, never the recording.
 * The agents answer in text, so nothing is read aloud.
 */
interface Heard { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }
interface Listener { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: Heard) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
type Maker = new () => Listener;
const maker = () => (typeof window === 'undefined' ? undefined : ((window as unknown as Record<string, Maker | undefined>).SpeechRecognition ?? (window as unknown as Record<string, Maker | undefined>).webkitSpeechRecognition));

const PROBLEM: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it in your browser, or type instead.', 'service-not-allowed': 'The microphone is blocked. Allow it in your browser, or type instead.',
  'audio-capture': 'No microphone was found. You can type instead.', 'no-speech': 'I did not hear anything. Press the microphone to try again.', network: 'Speech is not available in this browser. Try Chrome or Edge, or type instead.',
};

/**
 * Listens until the person presses the microphone again, through any pauses. The words appear in the box as they are
 * heard. When listening stops, they stay in the box to check, change and send, so nothing is sent by mistake.
 * Browsers end listening after a silence or a minute or so, so it quietly starts again until the person stops it.
 */
export function useVoice(onLive: (text: string) => void) {
  const [can, setCan] = useState(false);
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState('');
  const rec = useRef<Listener | null>(null);
  const session = useRef<{ done: string; want: boolean; quick: number } | null>(null);
  const live = useRef(onLive);
  useEffect(() => { live.current = onLive; });
  useEffect(() => { setCan(!!maker()); return () => { session.current = null; const r = rec.current; rec.current = null; r?.abort(); }; }, []);

  const join = (a: string, b: string) => `${a} ${b}`.replace(/\s+/g, ' ').trim();
  const listen = useCallback(function listen() {
    const Make = maker(), s = session.current;
    if (!Make || !s) return;
    const r = new Make();
    let heard = '';
    const began = Date.now();
    r.lang = 'en-GB'; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => { if (rec.current !== r) return; heard = Array.from(e.results, (x) => x[0].transcript).join(' '); live.current(join(s.done, heard)); };
    // Silence is normal while someone thinks, so only a real problem stops listening
    r.onerror = (e) => { if (rec.current !== r || e.error === 'no-speech' || e.error === 'aborted') return; s.want = false; setProblem(PROBLEM[e.error] ?? 'That did not work. Please try again, or type instead.'); };
    r.onend = () => {
      if (rec.current !== r) return; // cancelled, or the page has changed
      rec.current = null;
      s.done = join(s.done, heard);
      s.quick = Date.now() - began < 1000 ? s.quick + 1 : 0;
      if (s.want && s.quick < 5) { listen(); return; } // the browser stopped, not the person
      session.current = null;
      setOn(false);
      live.current(s.done);
    };
    rec.current = r;
    try { r.start(); } catch { rec.current = null; session.current = null; setOn(false); }
  }, []);

  /** Starts listening. Words already in the box stay, and new words are added after them. */
  const start = useCallback((already = '') => {
    if (session.current || !maker()) return;
    session.current = { done: already.trim(), want: true, quick: 0 };
    setProblem('');
    setOn(true);
    listen();
  }, [listen]);
  /** Stops listening and leaves the words in the box. */
  const stop = useCallback(() => { const s = session.current; if (!s) return; s.want = false; if (rec.current) rec.current.stop(); else { session.current = null; setOn(false); } }, []);
  /** Stops at once, without changing the box: used when the person types or sends. */
  const cancel = useCallback(() => { session.current = null; const r = rec.current; rec.current = null; r?.abort(); setOn(false); }, []);
  return { can, on, problem, start, stop, cancel };
}
export type Voice = ReturnType<typeof useVoice>;

/** A solid microphone, so it reads clearly at a small size. */
const MicIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" stroke="none" /><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500v3M8.500 21.500h7" /></svg>;

export function Mic({ v, name, disabled, text = '' }: { v: Voice; name: string; disabled?: boolean; text?: string }) {
  if (!v.can) return null;
  return <button type="button" className={`mic ${v.on ? 'on' : ''}`} aria-pressed={v.on} aria-label={v.on ? 'Stop listening' : `Speak to ${name}`} title={v.on ? 'Stop listening' : 'Speak'} disabled={disabled && !v.on} onClick={() => (v.on ? v.stop() : v.start(text))}>{v.on ? <span className="bars" aria-hidden="true"><i /><i /><i /><i /></span> : <MicIcon />}</button>;
}

export function VoiceNote({ v }: { v: Voice }) {
  return <p className={`voicenote ${v.on || v.problem ? '' : 'hide'}`} role="status">{v.on ? <><b>Listening. Take your time.</b> Press the microphone again when you have finished, then check the words and send. Your browser turns your speech into text, and may use its own online service.</> : v.problem}</p>;
}

/** The question box in both chats. */
export function AskBox({ name, placeholder, busy = false, onAsk }: { name: string; placeholder: string; busy?: boolean; onAsk: (text: string) => void }) {
  const [q, setQ] = useState('');
  const v = useVoice(setQ);
  const box = useRef<HTMLInputElement>(null);
  const wasOn = useRef(false);
  // When listening stops, put the cursor back in the box so the words can be checked and sent
  useEffect(() => { if (wasOn.current && !v.on) box.current?.focus(); wasOn.current = v.on; }, [v.on]);
  return (
    <>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); if (!q.trim() || busy) return; v.cancel(); onAsk(q); setQ(''); }}>
        <input ref={box} aria-label={`Ask ${name}`} placeholder={v.on ? 'Listening…' : placeholder} maxLength={400} autoFocus value={q} onChange={(e) => { if (v.on) v.cancel(); setQ(e.target.value); }} />
        <Mic v={v} name={name} disabled={busy} text={q} />
        <button className="btn" aria-label="Ask" disabled={busy || !q.trim()}><Icon name="arrow" size={20} /></button>
      </form>
      <VoiceNote v={v} />
    </>
  );
}
