'use client';

import React from 'react';
import Link from 'next/link';
import { useWhitman } from '../context/WhitmanContext';
import { WillmanLogo } from '../components/WillmanLogo';
import { ArrowRight } from 'lucide-react';

export default function HomePage() {
  const { currentUser } = useWhitman();

  return (
    <div className="w-full max-w-xl mx-auto px-4 py-10 text-center space-y-10">
      <div className="flex justify-center">
        <WillmanLogo variant="stacked" theme="dark" size="lg" />
      </div>

      <div className="max-w-xs mx-auto">
        <Link
          href={currentUser ? '/dashboard' : '/login'}
          className="w-full min-h-12 inline-flex items-center justify-center gap-2.5 bg-lionGold-500 hover:bg-lionGold-400 text-burgundy-950 font-black px-6 py-4 rounded-xl text-base shadow-gold-glow transition active:scale-[0.99]"
        >
          <span>{currentUser ? 'Ir a mi aula virtual' : 'Ingresar al aula virtual'}</span>
          <ArrowRight className="w-5 h-5" />
        </Link>
      </div>
    </div>
  );
}
