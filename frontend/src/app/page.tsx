'use client';

import React from 'react';
import Link from 'next/link';
import { useWhitman } from '../context/WhitmanContext';
import { ArrowRight } from 'lucide-react';

export default function HomePage() {
  const { currentUser } = useWhitman();

  return (
    <div className="w-full max-w-xl mx-auto px-4 py-10 text-center space-y-8">
      <div className="space-y-2">
        <h1 className="text-5xl sm:text-6xl font-black font-serif tracking-widest text-white uppercase">
          WHITMAN
        </h1>
        <p className="text-base sm:text-xl text-burgundy-200 font-medium">
          Academia Preuniversitaria & Colegio
        </p>
      </div>

      <div className="max-w-xs mx-auto">
        <Link
          href={currentUser ? '/dashboard' : '/login'}
          className="w-full min-h-12 inline-flex items-center justify-center gap-2.5 bg-lionGold-500 hover:bg-lionGold-400 text-burgundy-950 font-black px-6 py-4 rounded-xl text-base transition active:scale-[0.99]"
        >
          <span>{currentUser ? 'Ir a mi aula virtual' : 'Ingresar al aula virtual'}</span>
          <ArrowRight className="w-5 h-5" />
        </Link>
      </div>
    </div>
  );
}
