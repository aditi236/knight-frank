'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { CriteriaDialog } from '../../components/CriteriaDialog.tsx';
import { change, EnquiriesDetail, FootCard, kindOf, OwnedCard, PhotoCard, QuickLook, Ring, splitBy, PaperLink, usePapers } from '../../components/DashboardParts.tsx';
import { AdviserPhoto, Badge, Icon, type IconName } from '../../components/Icon.tsx';
import { AgentBar } from '../../components/Assistant.tsx';
import { useMessages } from '../../components/News.tsx';
import { CurrencySelect, day, Dialog, EnquiryDialog, Shell, Tip } from '../../components/ui.tsx';
import { useBecause } from '../../components/useBecause.ts';
import { draftFor } from '../../lib/assistant.ts';
import { missText } from '../../lib/brief.ts';
import { criteriaRows } from '../../lib/criteria.ts';
import { criteriaLink, fit, money, sortBy } from '../../lib/search.ts';
import { useStore } from '../../lib/store.tsx';
import type { Property } from '../../lib/types.ts';

const RECOMMENDED = '/portal?set=recommended#results';

export default function Dashboard() {
  return <Shell side="client"><Suspense><Content /></Suspense></Shell>;
}

/**
 * One screen: what the client owns, what they could buy next, and who can help. What's new is in the bell at the top.
 * The open pop-up is kept in the address (?open=documents, or a property id),
 * so the assistant and links can open it, and the Back button closes it.
 */
function Content() {
  const s = useStore();
  const c = s.client!;
  const open = useSearchParams().get('open');
  const show = (x: string) => window.history.pushState(null, '', `/dashboard?open=${x}`);
  const close = () => window.history.replaceState(null, '', '/dashboard');
  // My portfolio and the full recommendations used to be pop-ups here. Old addresses still work
  const router = useRouter();
  const moved = open === 'portfolio' ? '/portfolio' : open === 'recommended' ? RECOMMENDED : undefined;
  useEffect(() => { if (moved) { window.history.replaceState(null, '', '/dashboard'); router.push(moved); } }, [moved, router]);
  const [enquiry, setEnquiry] = useState<{ property?: Property; draft?: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const because = useBecause();
  const papers = usePapers(c);

  const { unread } = useMessages();
  const matches = s.deals.filter((p) => fit(p, c.criteria).full);
  const near = sortBy(s.deals.filter((p) => fit(p, c.criteria).near), 'yield');
  // New or changed matches come first, then those closest to what the client owns, saved, opened or searched for
  const changed = (p: Property) => Number(unread.some((u) => u.propertyId === p.id));
  const ranked = sortBy(matches, 'yield').sort((a, b) => changed(b) - changed(a) || because(b).score - because(a).score);
  const misses = (p: Property) => `Misses one: ${missText(p, c, s.currency).replace('the range', 'your range').replace('the target', 'your target')}`;
  const top = [...ranked, ...near];
  const card = (p: Property) => { const f = fit(p, c.criteria); return <PhotoCard key={p.id} p={p} met={f.met} why={f.full ? because(p).text ?? 'Meets all 5 of your criteria' : misses(p)} onOpen={() => show(p.id)} />; };
  const enquire = (p: Property) => { close(); setEnquiry({ property: p, draft: draftFor(c, p) }); };
  const look = s.deals.find((p) => p.id === open);

  const sum = (k: 'valueUsd' | 'paidUsd' | 'incomeUsd') => c.portfolio.reduce((n, h) => n + h[k], 0);
  const value = sum('valueUsd'), gain = value - sum('paidUsd');
  const mine = s.enquiries.filter((e) => e.clientId === c.id);
  // "AED 1,535m" is too long for the ring, so a currency code goes on the second line
  const inRing = (usd: number, name: string) => { const [n, unit] = money(usd, s.currency).split(' ').reverse(); return <>{n}<small>{unit ? `${unit} ${name}` : name}</small></>; };
  const owns = c.portfolio.length > 0;
  const replies = unread.filter((u) => u.section === 'activity').length;
  // The newest reply first, then the newest question
  const latest = [...mine].sort((a, b) => (b.repliedAt ?? b.at).localeCompare(a.repliedAt ?? a.at) || Number(!!b.reply) - Number(!!a.reply)).slice(0, 2);
  const facts = criteriaRows(c.criteria, s.currency);
  const FACT_ICON: Record<string, IconName> = { Regions: 'globe', Countries: 'pin', Property: 'building', 'Deal size': 'coins', 'Net yield': 'percent', Tenure: 'key', Strategy: 'target' };
  const k = c.criteria;
  const few = (l: string[], many: string) => (l.length > 2 ? `${l.length} ${many}` : l.join(', ')) || many;
  // The assistant's ready first reply, counted from the client's own data
  const say = [matches.length > 0 && `${matches.length} ${matches.length === 1 ? 'property meets' : 'properties meet'} all 5 of your criteria`, unread.length > 0 && `you have ${unread.length} new ${unread.length === 1 ? 'message' : 'messages'}`].filter(Boolean).join(', and ');
  const first = `Hello ${c.contact.split(' ')[0]}. ${say ? `${say[0].toUpperCase()}${say.slice(1)}. ` : ''}What would you like to know?`;
  const tries = ['What do you recommend for me?', ...(unread.length ? ['What is new?'] : []), ...(top[0] ? [`Tell me about ${top[0].name}`] : []), 'Show me my criteria'].slice(0, 4);
  const fresh = papers.filter((d) => d.status === 'New').length;

  return (
    <div className={`dash ${owns ? '' : 'solo'}`}>
      <div className="hello2">
        <h1>Welcome back, {c.contact.split(' ')[0]}</h1>
        <AgentBar hello={first} tries={tries} />
        <div className="person" data-guide="adviser"><AdviserPhoto size={52} /><p>Your adviser<b>{c.adviser}</b></p><button className="btn" onClick={() => setEnquiry({})}><Icon name="chat" size={20} />Contact</button></div>
      </div>

      {owns && <section className="slab own" data-guide="portfolio">
        <header><h2><Link href="/portfolio">My portfolio<Icon name="next" /></Link></h2><CurrencySelect /></header>
        <div className="sum">
          <Ring size={176} parts={splitBy(c.portfolio, (h) => kindOf(h.assetClass))} label={inRing(value, 'total')} show={(name, usd) => inRing(usd, name)} />
          <p className={`stat ${gain < 0 ? '' : 'up'}`}><b>{change(gain, s.currency)}</b><Tip text="The current value of your properties, minus their purchase price.">change in value</Tip></p>
          <p className="stat"><b>{money(sum('incomeUsd'), s.currency)}</b><Tip text="What all your properties earn together in one year.">income a year</Tip></p>
        </div>
        <div className="pcards">{c.portfolio.map((h) => <OwnedCard key={h.name} h={h} />)}</div>
      </section>}

      <section className={`slab ${owns ? 'next3' : 'own'}`} data-guide="recommended">
        <header><h2><Link href={RECOMMENDED}>Recommended for you<Icon name="next" /></Link></h2>{!owns && <CurrencySelect />}</header>
        {top.length ? <div className="pcards">{top.slice(0, owns ? 3 : 4).map(card)}</div> : <p className="grey">Nothing fits today. Try widening your criteria.</p>}
      </section>

      <div className="foot2">
        <FootCard data-guide="enquiries" icon="chat" title="Enquiries" onOpen={() => show('activity')} tag={replies > 0 && <span className="tag red">{replies} new {replies === 1 ? 'reply' : 'replies'}</span>}>
          {latest.length ? <ul>{latest.map((e) => <li key={e.id}><button aria-haspopup="dialog" onClick={() => show('activity')}>{e.reply ? <AdviserPhoto size={34} /> : <Badge name="chat" />}<span className="ftext"><b>{e.topic[0].toUpperCase() + e.topic.slice(1)}</b><small>{e.reply ? `Layla replied ${day(e.repliedAt!)}` : `Sent ${day(e.at)}`}</small></span>{!e.reply && <i className="tag amber">Waiting</i>}</button></li>)}</ul>
            : <p>No questions yet. Press Contact to ask Layla about any property, or your plans.</p>}
        </FootCard>
        <FootCard data-guide="documents" icon="file" title="Documents" onOpen={() => show('documents')} tag={fresh > 0 && <span className="tag red">{fresh} new</span>}>
          {papers.length ? <ul>{papers.slice(0, 2).map((d) => <li key={d.id}><PaperLink d={d}><Badge name={d.tone === 'amber' ? 'key' : d.memo ? 'download' : 'file'} tone={d.status === 'New' ? 'rose' : 'clay'} /><span className="ftext"><b>{d.short}</b><small>{d.kind}, {day(d.at)}</small></span>{d.status !== 'New' && <i className={`tag ${d.tone}`}>{d.status}</i>}</PaperLink></li>)}</ul>
            : <p>Documents that Layla shares with you will appear here.</p>}
        </FootCard>
        <FootCard data-guide="criteria" icon="sliders" title="My criteria" onOpen={() => show('criteria')} action={<button className="text" onClick={() => setEditing(true)}>Edit</button>}>
          <dl>
            <div><dt>Looking for</dt><dd>{few(k.assetClasses.map(kindOf), 'asset classes')}</dd></div>
            <div><dt>Where</dt><dd>{few(k.regions, 'regions')}</dd></div>
            <div><dt>Price</dt><dd>{money(k.minPriceUsd, s.currency)} to {money(k.maxPriceUsd, s.currency)}</dd></div>
            <div><dt>Net yield</dt><dd>{k.minYieldPct.toFixed(1)}% or more</dd></div>
          </dl>
        </FootCard>
        {!owns && <section className="fcard" data-guide="portfolio"><header><Link className="fhead" href="/portfolio"><Icon name="pie" size={20} /><h2>My portfolio</h2><Icon name="next" size={18} /></Link></header><p>Nothing added yet. Layla can add the properties you own, so you can follow it here.</p></section>}
      </div>

      {open === 'criteria' && <Dialog key="criteria" title="My criteria" onClose={close}>
        <dl className="facts">{[...facts, ['Strategy', c.criteria.strategy]].map(([k, v]) => <div key={k}><dt><Icon name={FACT_ICON[k]} /> {k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="row"><button className="btn" onClick={() => { close(); setEditing(true); }}>Edit my criteria</button><Link className="btn line" href={criteriaLink(c.criteria)}>Search the portal with these</Link></div>
      </Dialog>}
      {open === 'documents' && <Dialog key="documents" title="My documents" onClose={close}>
        {papers.length ? <ul className="list">{papers.map((d) => <li key={d.id}><PaperLink d={d} className="withicon"><Badge name={d.tone === 'amber' ? 'key' : d.memo ? 'download' : 'file'} tone={d.tone === 'red' ? 'rose' : 'clay'} /><span><b>{d.name}</b><small>{day(d.at)}{d.memo && ', PDF download'}</small></span></PaperLink><span className={`tag ${d.tone}`}>{d.status}</span></li>)}</ul> : <p className="grey">Memorandums and confidentiality agreements (NDAs) will appear here.</p>}
      </Dialog>}
      {open === 'activity' && <Dialog key="activity" title="My enquiries" onClose={close}><EnquiriesDetail c={c} onAsk={() => { close(); setEnquiry({}); }} /></Dialog>}
      {look && <QuickLook key={look.id} p={look} c={c} because={because(look).text} onEnquire={() => enquire(look)} onClose={close} />}

      {enquiry && <EnquiryDialog {...enquiry} onClose={() => setEnquiry(null)} />}
      {editing && <CriteriaDialog c={c} onClose={() => setEditing(false)} />}
    </div>
  );
}
