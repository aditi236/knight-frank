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

/** True when the last request was spoken, so the agent listens again after it asks a question. */
let spoken = false;
export const typed = () => { spoken = false; };
export const wasSpoken = () => spoken;

export function useVoice(onText: (text: string) => void, onLive: (text: string) => void) {
  const [can, setCan] = useState(false);
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState('');
  const rec = useRef<Listener | null>(null);
  const call = useRef({ onText, onLive });
  useEffect(() => { call.current = { onText, onLive }; });
  useEffect(() => { setCan(!!maker()); return () => { const r = rec.current; rec.current = null; r?.abort(); }; }, []);

  /** again: the agent asked something, so silence is not a problem to report. */
  const start = useCallback((again = false) => {
    const Make = maker();
    if (!Make || rec.current) return;
    const r = new Make();
    let words = '', failed = false;
    r.lang = 'en-GB'; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => { words = Array.from(e.results, (x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); if (rec.current === r) call.current.onLive(words); };
    r.onerror = (e) => { failed = true; if (rec.current === r && e.error !== 'aborted' && !again) setProblem(PROBLEM[e.error] ?? 'That did not work. Please try again, or type instead.'); };
    r.onend = () => {
      if (rec.current !== r) return; // cancelled, or the page has changed
      rec.current = null;
      setOn(false);
      call.current.onLive('');
      if (words && !failed) { spoken = true; call.current.onText(words); }
    };
    rec.current = r;
    setProblem('');
    try { r.start(); setOn(true); } catch { rec.current = null; }
  }, []);
  /** Finishes and sends what was heard. */
  const stop = useCallback(() => rec.current?.stop(), []);
  /** Stops without sending anything. */
  const cancel = useCallback(() => { const r = rec.current; rec.current = null; r?.abort(); setOn(false); }, []);
  return { can, on, problem, start, stop, cancel };
}
export type Voice = ReturnType<typeof useVoice>;

/** A solid microphone, so it reads clearly at a small size. */
const MicIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" stroke="none" /><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500v3M8.500 21.500h7" /></svg>;

export function Mic({ v, name, disabled }: { v: Voice; name: string; disabled?: boolean }) {
  if (!v.can) return null;
  return <button type="button" className={`mic ${v.on ? 'on' : ''}`} aria-pressed={v.on} aria-label={v.on ? 'Stop listening and send' : `Speak to ${name}`} title={v.on ? 'Stop and send' : 'Speak'} disabled={disabled} onClick={() => (v.on ? v.stop() : v.start())}>{v.on ? <span className="bars" aria-hidden="true"><i /><i /><i /><i /></span> : <MicIcon />}</button>;
}

export function VoiceNote({ v }: { v: Voice }) {
  return <p className={`voicenote ${v.on || v.problem ? '' : 'hide'}`} role="status">{v.on ? <><b>Listening. Speak now.</b> Your browser turns your speech into text, and may use its own online service.</> : v.problem}</p>;
}

/** The question box in both chats. `again` changes each time the agent asks something that needs an answer. */
export function AskBox({ name, placeholder, busy = false, again, onAsk }: { name: string; placeholder: string; busy?: boolean; again?: number; onAsk: (text: string) => void }) {
  const [q, setQ] = useState('');
  const v = useVoice(onAsk, setQ);
  const { start } = v;
  useEffect(() => { if (again && wasSpoken() && !document.querySelector('dialog[open]')) start(true); }, [again, start]);
  return (
    <>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); if (!q.trim() || busy) return; v.cancel(); typed(); onAsk(q); setQ(''); }}>
        <input aria-label={`Ask ${name}`} placeholder={v.on ? 'Listening…' : placeholder} maxLength={400} autoFocus value={q} onChange={(e) => { if (v.on) v.cancel(); setQ(e.target.value); }} />
        <Mic v={v} name={name} disabled={busy} />
        <button className="btn" aria-label="Ask" disabled={busy || !q.trim()}><Icon name="arrow" size={20} /></button>
      </form>
      <VoiceNote v={v} />
    </>
  );
}
