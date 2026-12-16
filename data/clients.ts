/** Fictional clients and starting records for the demo. No real person or company is shown. */
import type { Client, Doc, Pick, Update, WaMessage } from '../lib/types.ts';

const IND = 'Industrial, Logistics & Data Centres';
const ADVISER = 'Layla Haddad';

export const CLIENTS: Client[] = [
  {
    id: 'C1', contact: 'Sara Rahman', email: 'sara@client.example', organisation: 'Rahman Family Office', type: 'Family office', colour: '#1f4d4a', initials: 'RF',
    team: [{ name: 'Sara Rahman', role: 'Investment manager' }, { name: 'Yusuf Rahman', role: 'Principal' }], adviser: ADVISER,
    caresAbout: ['Steady income', 'Privacy', 'Time saved'],
    criteria: { regions: ['Middle East', 'Europe'], assetClasses: ['Hotels', 'Mixed Use'], minPriceUsd: 40e6, maxPriceUsd: 140e6, minYieldPct: 6.5, freeholdOnly: true, strategy: 'Long-term income' },
    portfolio: [
      { name: 'Palm Court Hotel', city: 'Dubai', region: 'Middle East', assetClass: 'Hotels', paidUsd: 62e6, valueUsd: 71e6, incomeUsd: 5.1e6, leaseExpiry: 'Operator until 2034', image: '1551882547-ff40c63fe5fa' },
      { name: 'Rua Nova House', city: 'Lisbon', region: 'Europe', assetClass: 'Mixed Use', paidUsd: 38e6, valueUsd: 41e6, incomeUsd: 2.5e6, leaseExpiry: '2029', image: '1460317442991-0ec209397118' },
      { name: 'Olive Yard', city: 'Amman', region: 'Middle East', assetClass: 'Mixed Use', paidUsd: 24e6, valueUsd: 23e6, incomeUsd: 1.7e6, leaseExpiry: '2027', image: '1545324418-cc1a3fa10c00' },
    ],
  },
  {
    id: 'C2', contact: 'Daniel Hughes', email: 'daniel@client.example', organisation: 'Northbridge Pension Fund', type: 'Pension fund', colour: '#23395d', initials: 'NP',
    team: [{ name: 'Daniel Hughes', role: 'Head of property' }, { name: 'Priya Nair', role: 'Committee secretary' }], adviser: ADVISER,
    caresAbout: ['Long leases', 'High occupancy', 'Evidence for committee'],
    criteria: { regions: ['UK', 'Europe', 'Australia'], assetClasses: ['Offices', IND], minPriceUsd: 80e6, maxPriceUsd: 250e6, minYieldPct: 5, freeholdOnly: true, strategy: 'Secure, long-term income' },
    portfolio: [
      { name: 'Meridian House', city: 'London', region: 'UK', assetClass: 'Offices', paidUsd: 182e6, valueUsd: 174e6, incomeUsd: 9.2e6, leaseExpiry: '2033', image: '1554469384-e58fac16e23a' },
      { name: 'Severn Distribution Centre', city: 'Bristol', region: 'UK', assetClass: IND, paidUsd: 96e6, valueUsd: 118e6, incomeUsd: 6.1e6, leaseExpiry: '2036', image: '1553413077-190dd305871c' },
      { name: 'Spree Offices', city: 'Berlin', region: 'Europe', assetClass: 'Offices', paidUsd: 121e6, valueUsd: 126e6, incomeUsd: 6.4e6, leaseExpiry: '2028', image: '1448630360428-65456885c650' },
    ],
  },
  {
    id: 'C3', contact: 'Maya Chen', email: 'maya@client.example', organisation: 'Redwood Peak Capital', type: 'Private equity', colour: '#6b2f2a', initials: 'RP',
    team: [{ name: 'Maya Chen', role: 'Investment director' }, { name: 'Tom Alder', role: 'Analyst' }], adviser: ADVISER,
    caresAbout: ['Speed', 'Price changes', 'Room to raise income'],
    criteria: { regions: ['Europe', 'USA', 'Asia'], assetClasses: [IND, 'Retail', 'Offices'], minPriceUsd: 30e6, maxPriceUsd: 120e6, minYieldPct: 7, freeholdOnly: false, strategy: 'Buy, improve and sell' },
    portfolio: [
      { name: 'Elbe Trade Park', city: 'Dresden', region: 'Europe', assetClass: IND, paidUsd: 44e6, valueUsd: 53e6, incomeUsd: 3.9e6, leaseExpiry: '2027', image: '1586528116311-ad8dd3c8310d' },
      { name: 'Cedar Street Offices', city: 'Denver', region: 'USA', assetClass: 'Offices', paidUsd: 58e6, valueUsd: 55e6, incomeUsd: 4.6e6, leaseExpiry: '2026', image: '1479839672679-a46483c0e7c8' },
    ],
  },
  {
    id: 'C4', contact: 'Omar Aziz', email: 'omar@client.example', organisation: 'Gulf Horizon Holdings', type: 'Sovereign investor', colour: '#3d3a5c', initials: 'GH',
    team: [{ name: 'Omar Aziz', role: 'Director, real assets' }], adviser: ADVISER, caresAbout: ['Scale', 'Stability'],
    criteria: { regions: ['Europe', 'UK', 'USA'], assetClasses: [IND, 'Offices'], minPriceUsd: 150e6, maxPriceUsd: 500e6, minYieldPct: 5, freeholdOnly: true, strategy: 'Large, stable holdings' }, portfolio: [],
  },
  {
    id: 'C5', contact: 'Elena Rossi', email: 'elena@client.example', organisation: 'Continental Income REIT', type: 'REIT', colour: '#4f5b2a', initials: 'CI',
    team: [{ name: 'Elena Rossi', role: 'Acquisitions manager' }], adviser: ADVISER, caresAbout: ['Reliable income', 'Portfolio fit'],
    criteria: { regions: ['Europe'], assetClasses: [IND, 'Retail'], minPriceUsd: 50e6, maxPriceUsd: 160e6, minYieldPct: 6, freeholdOnly: true, strategy: 'Dividend income' }, portfolio: [],
  },
  {
    id: 'C6', contact: 'James Okoro', email: 'james@client.example', organisation: 'Meridian Developments', type: 'Developer', colour: '#5a4420', initials: 'MD',
    team: [{ name: 'James Okoro', role: 'Managing director' }], adviser: ADVISER, caresAbout: ['Room for improvement'],
    criteria: { regions: ['Africa', 'Middle East', 'Europe'], assetClasses: ['Mixed Use', IND], minPriceUsd: 20e6, maxPriceUsd: 150e6, minYieldPct: 7, freeholdOnly: false, strategy: 'Develop and improve' }, portfolio: [],
  },
];

export const STAFF = { email: 'layla@knightfrank.example', name: ADVISER };
export const DEMO_PASSWORD = 'demo2026';

export const UPDATES: Update[] = [
  { id: 'u1', clientId: 'C1', label: 'New match', title: 'Olaya Quarter in Riyadh meets all five of your criteria', body: 'Freehold mixed use at a 7.0% yield. Its second phase is still being leased.', button: 'View property', href: '/property/KF-S052', propertyId: 'KF-S052', section: 'recommended', at: '2026-12-15' },
  { id: 'u2', clientId: 'C1', label: 'Document added', title: 'The NDA brief for a confidential Abu Dhabi hotel is ready', body: 'Read the short brief, then request access if you are interested.', button: 'See the opportunity', href: '/property/KF-S048', propertyId: 'KF-S048', section: 'documents', at: '2026-12-15' },
  { id: 'u3', clientId: 'C1', label: 'Criteria changed', title: 'Your minimum yield moved from 6.0% to 6.5%', body: 'Layla made this change after your call on 11 December. Please check it is right.', button: 'Check my criteria', href: '/dashboard?open=criteria', section: 'criteria', at: '2026-12-14' },
  { id: 'u4', clientId: 'C2', label: 'Lease news', title: 'Aldgate Exchange: its largest tenant plans to leave', body: 'The average lease falls from 7.8 to 5.1 years. It still meets your criteria, but long leases matter to you.', button: 'Compare with Kanalhaus', href: '/compare?ids=KF-S026,KF-S020', propertyId: 'KF-S026', section: 'recommended', at: '2026-12-15' },
  { id: 'u5', clientId: 'C2', label: 'Lease expiry', title: 'Spree Offices in your portfolio has leases ending in 2028', body: 'You may want to plan for this before your next committee meeting.', button: 'View my portfolio', href: '/portfolio', section: 'portfolio', at: '2026-12-13' },
  { id: 'u6', clientId: 'C3', label: 'Price change', title: 'Parkside Retail Centre now meets all five of your criteria', body: 'The price fell from €96m to €88m, which lifts the yield from 6.6% to 7.2%.', button: 'View property', href: '/property/KF-S019', propertyId: 'KF-S019', section: 'recommended', at: '2026-12-15' },
  { id: 'u7', clientId: 'C3', label: 'Lease expiry', title: 'Cedar Street Offices has leases ending this year', body: 'This is in your own portfolio. Your adviser can discuss the options.', button: 'View my portfolio', href: '/portfolio', section: 'portfolio', at: '2026-12-14' },
];

export const DOCS: Doc[] = [
  { id: 'd1', clientId: 'C1', name: 'NDA brief: confidential Abu Dhabi hotel', kind: 'NDA brief', status: 'New', at: '2026-12-15', propertyId: 'KF-S048' },
  { id: 'd2', clientId: 'C1', name: 'Investment memorandum: Hotel Miradouro', kind: 'Memorandum', status: 'Opened', at: '2026-12-09', propertyId: 'KF-S021' },
  { id: 'd3', clientId: 'C2', name: 'Investment memorandum: Aldgate Exchange', kind: 'Memorandum', status: 'Opened', at: '2026-12-08', propertyId: 'KF-S026' },
  { id: 'd4', clientId: 'C3', name: 'Investment memorandum: Parkside Retail Centre', kind: 'Memorandum', status: 'New', at: '2026-12-15', propertyId: 'KF-S019' },
];

export const PICKS: Pick[] = [
  { clientId: 'C1', propertyId: 'KF-S050', at: '2026-12-12', note: 'The yield is just under your target, but the marina location is hard to find. Worth a conversation.' },
  { clientId: 'C1', propertyId: 'KF-S021', at: '2026-12-10', note: 'A good fit beside Rua Nova House, which you already own in Lisbon.' },
  { clientId: 'C2', propertyId: 'KF-S020', at: '2026-12-12', note: 'A strong energy rating and a lower-risk alternative to Aldgate Exchange.' },
  { clientId: 'C3', propertyId: 'KF-S035', at: '2026-12-11', note: 'Discounted, with clear scope to refurbish and raise the income.' },
];

export const SHORTLISTS: Record<string, string[]> = { C1: ['KF-S021', 'KF-S052'], C2: ['KF-S026', 'KF-S020'], C3: ['KF-S019'] };
export const VIEWED: Record<string, string[]> = { C1: ['KF-S021', 'KF-S049', 'KF-S050'], C2: ['KF-S026', 'KF-S014', 'KF-S020'], C3: ['KF-S035', 'KF-S013', 'KF-S019'] };

/** Messages from the adviser to the simulated WhatsApp agent. The last three arrive when the adviser plays them. */
export const WHATSAPP: WaMessage[] = [
  { id: 'w1', clientId: 'C1', at: '2026-12-15', added: true, text: 'Just off the phone with Sara. The family would also look at the UK now, and could stretch to $160m for the right hotel. Yusuf signs off anything above $100m.', details: [
    { id: 'w1a', kind: 'Criteria', text: 'Would also look at the UK', words: 'would also look at the UK', patch: { regions: ['UK'] } },
    { id: 'w1b', kind: 'Criteria', text: 'Could go up to $160m for the right hotel', words: 'could stretch to $160m for the right hotel', patch: { maxPriceUsd: 160e6 } },
    { id: 'w1c', kind: 'Decision', text: 'Yusuf approves anything above $100m', words: 'Yusuf signs off anything above $100m' }] },
  { id: 'w2', clientId: 'C3', at: '2026-12-14', added: true, text: 'Maya says a 6.5% yield is fine now if there is room to add value. Redwood wants to close before the end of March.', details: [
    { id: 'w2a', kind: 'Criteria', text: 'Accepts a 6.5% yield if there is room to add value', words: 'a 6.5% yield is fine now', patch: { minYieldPct: 6.5 } },
    { id: 'w2b', kind: 'Timing', text: 'Wants to complete by the end of March', words: 'close before the end of March' }] },
  { id: 'w3', clientId: 'C2', at: '2026-12-11', added: true, text: 'Met Daniel today. The next committee is on 14 January, and Priya needs the papers a week before. No short leases.', details: [
    { id: 'w3a', kind: 'Timing', text: 'Next committee meeting: 14 January', words: 'next committee is on 14 January' },
    { id: 'w3b', kind: 'Documents', text: 'Priya needs the papers one week before', words: 'Priya needs the papers a week before' },
    { id: 'w3c', kind: 'Preference', text: 'Does not want short leases', words: 'No short leases' }] },
  { id: 'w4', at: '2026-12-11', added: true, text: 'Running ten minutes late for the marina viewing.', details: [] },
  { id: 'w5', clientId: 'C5', at: '2026-12-16', added: false, text: 'Elena called. They sold a retail park, so there is about $90m to spend before June. Mornings are best for calls.', details: [
    { id: 'w5a', kind: 'Budget', text: 'About $90m to spend, from a retail park sale', words: 'about $90m to spend' },
    { id: 'w5b', kind: 'Timing', text: 'Wants to buy before June', words: 'before June' },
    { id: 'w5c', kind: 'Contact', text: 'Call in the morning', words: 'Mornings are best for calls' }] },
  { id: 'w6', clientId: 'C1', at: '2026-12-16', added: false, text: 'Sara wants to read the hotel operator agreement before any viewing, and is away from 20 to 27 December.', details: [
    { id: 'w6a', kind: 'Documents', text: 'Wants the hotel operator agreement before a viewing', words: 'read the hotel operator agreement before any viewing' },
    { id: 'w6b', kind: 'Contact', text: 'Away from 20 to 27 December', words: 'away from 20 to 27 December' }] },
  { id: 'w7', clientId: 'C4', at: '2026-12-16', added: false, text: 'Omar only wants to hear about large logistics sites until spring.', details: [
    { id: 'w7a', kind: 'Preference', text: 'Large logistics sites only, until spring', words: 'large logistics sites until spring' }] },
];
