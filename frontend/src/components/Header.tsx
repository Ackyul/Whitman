'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useWhitman } from '../context/WhitmanContext';
import { WillmanLogo } from './WillmanLogo';

export const Header: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, logout } = useWhitman();

  if (pathname === '/') {
    return null;
  }

  const avatarInitial = currentUser?.name
    ? currentUser.name.trim().charAt(0).toUpperCase()
    : 'W';

  const navLinkClass = (active: boolean) =>
    `px-3.5 py-2 rounded-xl text-sm font-bold transition ${
      active
        ? 'bg-burgundy-900 text-white'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-4">
          <Link href="/" className="inline-flex items-center shrink-0">
            <WillmanLogo variant="horizontal" theme="light" size="sm" />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link href="/" className={navLinkClass(pathname === '/')}>
              Inicio
            </Link>
            <Link href="/dashboard" className={navLinkClass(pathname === '/dashboard')}>
              Panel
            </Link>
            <Link href="/asistencia" className={navLinkClass(pathname === '/asistencia')}>
              Asistencias
            </Link>
            {currentUser?.role === 'DOCENTE' && (
              <>
                <Link href="/notas" className={navLinkClass(pathname === '/notas')}>
                  Notas
                </Link>
                <Link href="/usuarios" className={navLinkClass(pathname === '/usuarios')}>
                  Directorio
                </Link>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {currentUser ? (
              <div className="flex items-center gap-2 bg-slate-100 pl-1.5 pr-2 py-1 rounded-full border border-slate-200">
                <div className="w-8 h-8 rounded-full bg-burgundy-900 text-white font-bold flex items-center justify-center text-sm shrink-0">
                  {avatarInitial}
                </div>
                <span className="hidden sm:block text-sm font-bold text-slate-900 truncate max-w-[140px]">
                  {currentUser.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    router.push('/login');
                  }}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="min-w-9 min-h-9 flex items-center justify-center text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-full transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition flex items-center"
              >
                Ingresar
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
