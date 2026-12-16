'use client';
import { useMemo } from 'react';
import { becauseOf, signalsOf } from '../lib/describe.ts';
import { useStore } from '../lib/store.tsx';
import type { Property } from '../lib/types.ts';

/** Gives each property a score and a plain reason, from what this client owns, saved, opened and searched for. */
export function useBecause() {
  const { client, deals, shortlist, docs, searches } = useStore();
  return useMemo(() => {
    const signals = client && signalsOf(client, deals, { shortlist, docs, searches });
    return (p: Property): { score: number; text?: string } => (signals ? becauseOf(p, signals) : { score: 0 });
  }, [client, deals, shortlist, docs, searches]);
}
