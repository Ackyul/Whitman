'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { WhitmanProvider, useWhitman } from '../context/WhitmanContext';
import { TopNavBar } from './TopNavBar';
import { Bell } from 'lucide-react';

function InnerLayout({ children }: { children: React.ReactNode }) {
  const { realtimeToast } = useWhitman();
  const pathname = usePathname();
  const isHomePage = pathname === '/';

  return (
    <div className={`min-h-screen flex flex-col ${isHomePage ? 'bg-gradient-to-br from-[#020f3b] via-[#041a5e] to-[#082d99]' : 'bg-slate-50'}`}>
      <TopNavBar />

      {realtimeToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 bg-burgundy-950 text-white px-4 py-3.5 rounded-2xl shadow-lg border border-burgundy-800 flex items-start gap-3 sm:max-w-sm animate-in slide-in-from-bottom-5 duration-200"
        >
          <div className="w-8 h-8 rounded-xl bg-burgundy-900 text-lionGold-400 flex items-center justify-center shrink-0 mt-0.5">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white leading-snug">{realtimeToast.title}</p>
            <p className="text-xs text-burgundy-100 leading-snug break-words mt-0.5">
              {realtimeToast.description}
            </p>
          </div>
        </div>
      )}

      <main
        className={`flex-1 ${
          isHomePage
            ? 'flex items-center justify-center p-4'
            : 'max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 md:pb-6'
        }`}
      >
        {children}
      </main>
    </div>
  );
}

export const ClientLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <WhitmanProvider>
      <InnerLayout>{children}</InnerLayout>
    </WhitmanProvider>
  );
};
