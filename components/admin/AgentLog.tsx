'use client';
import { useStore } from '../../lib/store.tsx';
import { Badge, type IconName } from '../Icon.tsx';

const ICON: Record<string, IconName> = { 'Deal Scout': 'star', 'Adviser Assistant': 'chat', 'WhatsApp agent': 'sliders' };

/** Every line is written by the action itself, so this shows only what really happened. */
export function AgentLog() {
  const { log } = useStore();
  const name = (at: string) => new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const days = [...new Set(log.map((x) => name(x.at)))];
  return (
    <>
      <div className="deskhead" data-guide="log"><div><h1>Agent activity</h1><p className="grey">What the AI agents did, and who approved it. Newest first.</p></div></div>
      {!log.length ? <div className="slab"><div className="quiet"><Badge name="spark" /><h2>Nothing yet</h2><p className="grey">Publish a property or answer an enquiry, and it will appear here.</p></div></div>
        : days.map((d) => <section key={d} className="slab daylog"><h2>{d}</h2><ul>{log.filter((x) => name(x.at) === d).map((x) => <li key={x.id}><Badge name={ICON[x.agent] ?? 'spark'} /><span><b>{x.agent}</b><small>{x.text}</small></span><time dateTime={x.at}>{new Date(x.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time></li>)}</ul></section>)}
    </>
  );
}
