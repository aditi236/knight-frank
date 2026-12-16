'use client';
import { Suspense } from 'react';
import { AgentLog } from '../../components/admin/AgentLog.tsx';
import { Clients } from '../../components/admin/Clients.tsx';
import { Inbox } from '../../components/admin/Inbox.tsx';
import { useTab } from '../../components/admin/parts.tsx';
import { Properties } from '../../components/admin/Properties.tsx';
import { WhatsApp } from '../../components/admin/WhatsApp.tsx';
import { Shell } from '../../components/ui.tsx';

export default function AdminPage() {
  return <Shell side="staff"><Suspense><Admin /></Suspense></Shell>;
}

/** The tabs are in the top bar, and the open one is in the address. */
function Admin() {
  const tab = useTab();
  return <div className="wrap admin">{tab === 'Inbox' ? <Inbox /> : tab === 'Clients' ? <Clients /> : tab === 'Properties' ? <Properties /> : tab === 'WhatsApp' ? <WhatsApp /> : <AgentLog />}</div>;
}
