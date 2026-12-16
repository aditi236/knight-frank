import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { StoreProvider } from '../lib/store.tsx';
import { AssistantProvider } from '../components/Assistant.tsx';
import { MemoProvider } from '../components/Memo.tsx';
import './globals.css';

export const metadata: Metadata = {
  title: 'Global Investment Portal prototype',
  description: 'Prototype with sample data only',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" />
      </head>
      <body><StoreProvider><MemoProvider><AssistantProvider>{children}</AssistantProvider></MemoProvider></StoreProvider></body>
    </html>
  );
}
