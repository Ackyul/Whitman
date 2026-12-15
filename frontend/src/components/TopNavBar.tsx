'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useWhitman } from '../context/WhitmanContext';
import { UserBubbleMenu } from './UserBubbleMenu';
import { WillmanLogo } from './WillmanLogo';
import { checkGestionAccessApi } from '../lib/api';
import { Home, CalendarCheck, GraduationCap, ScanLine, Award } from 'lucide-react';

interface TopNavBarProps {
  activeTab?: 'inicio' | 'asistencias' | 'gestion' | 'garita' | 'notas';
  onTabChange?: (tab: 'inicio' | 'asistencias' | 'gestion' | 'garita' | 'notas') => void;
}

const AUTHORIZED_ADMIN_EMAILS = ['949237217yoshua@gmail.com', 'ticonavellido@gmail.com', 'secwillman01@gmail.com'];

export const TopNavBar: React.FC<TopNavBarProps> = ({ activeTab, onTabChange }) => {
  const pathname = usePathname();
  const { currentUser } = useWhitman();
  const [googleAdminEmail, setGoogleAdminEmail] = useState<string | null>(null);
  const [dbGestionAllowed, setDbGestionAllowed] = useState(false);

  useEffect(() => {
    try {
      const s = localStorage.getItem('whitman_google_admin_session');
      if (s) {
        const p = JSON.parse(s);
        if (p?.email) setGoogleAdminEmail(p.email.toLowerCase().trim());
      }
    } catch {}
  }, []);

  useEffect(() => {
    const emailToCheck = (googleAdminEmail || currentUser?.email || '').toLowerCase().trim();
    if (!emailToCheck) {
      setDbGestionAllowed(false);
      return;
    }
    if (AUTHORIZED_ADMIN_EMAILS.includes(emailToCheck)) {
      setDbGestionAllowed(true);
      return;
    }
    let active = true;
    checkGestionAccessApi(emailToCheck).then((res) => {
      if (active) setDbGestionAllowed(res.allowed);
    });
    return () => {
      active = false;
    };
  }, [googleAdminEmail, currentUser?.email]);

  if (!currentUser || pathname === '/' || pathname === '/login' || pathname === '/registro') {
    return null;
  }

  const isAsistenciaRoute = pathname === '/asistencia';
  const isGestionRoute = pathname === '/gestion';
  const isGaritaRoute = pathname === '/garita';
  const isNotasRoute = pathname === '/notas';

  const currentTab = activeTab
    ? activeTab
    : isNotasRoute
    ? 'notas'
    : isAsistenciaRoute
    ? 'asistencias'
    : isGestionRoute
    ? 'gestion'
    : isGaritaRoute
    ? 'garita'
    : 'inicio';

  const isAuthorizedGarita =
    currentUser.role === 'ADMIN' ||
    (currentUser.role === 'DOCENTE' &&
      (currentUser.hierarchy === 'JEFE_NORMAS' ||
        currentUser.hierarchy === 'AUXILIAR' ||
        currentUser.hierarchy === 'DIRECTOR' ||
        /auxiliar|normas|director/i.test(currentUser.hierarchyTitle || '')));

  // Asistencias: Alumnos y Padres ven su propia asistencia; en personal solo Coordinador, Secretaría, Auxiliar, Jefe de Normas o Director/Admin (NO profesores)
  const canAccessAsistencia =
    currentUser.role === 'ALUMNO' ||
    currentUser.role === 'PADRE' ||
    currentUser.role === 'ADMIN' ||
    (currentUser.role === 'DOCENTE' &&
      (currentUser.hierarchy === 'DIRECTOR' ||
        currentUser.hierarchy === 'COORDINADOR' ||
        currentUser.hierarchy === 'SECRETARIO' ||
        currentUser.hierarchy === 'AUXILIAR' ||
        currentUser.hierarchy === 'JEFE_NORMAS' ||
        /secretar|coordinad|auxiliar|normas|director/i.test(currentUser.hierarchyTitle || '')));

  const isStaffUser = currentUser.role === 'DOCENTE' || currentUser.role === 'ADMIN';

  const canAccessGestion =
    isStaffUser &&
    Boolean(
      currentUser.role === 'ADMIN' ||
        currentUser.hierarchy === 'DIRECTOR' ||
        currentUser.hierarchy === 'SECRETARIO' ||
        /director|secretar/i.test(currentUser.hierarchyTitle || '') ||
        dbGestionAllowed ||
        (currentUser.email && AUTHORIZED_ADMIN_EMAILS.includes(currentUser.email.toLowerCase().trim())) ||
        (googleAdminEmail && AUTHORIZED_ADMIN_EMAILS.includes(googleAdminEmail))
    );

  const desktopItemClass = (active: boolean) =>
    `px-3.5 py-2 rounded-xl text-sm font-bold transition flex items-center gap-2 ${
      active
        ? 'bg-burgundy-900 text-white'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  const mobileItemClass = (active: boolean) =>
    `relative flex-1 min-h-14 py-2 px-1 flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
      active ? 'text-burgundy-900' : 'text-slate-500 hover:text-slate-800'
    }`;

  return (
    <>
      {/* Header limpio */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="inline-flex items-center shrink-0">
              <WillmanLogo variant="horizontal" theme="light" size="sm" />
            </Link>

            {/* Navegación desktop */}
            <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-1">
              {onTabChange ? (
                <button
                  type="button"
                  onClick={() => onTabChange('inicio')}
                  className={desktopItemClass(currentTab === 'inicio')}
                >
                  <Home className="w-4 h-4" />
                  <span>Inicio</span>
                </button>
              ) : (
                <Link href="/dashboard" className={desktopItemClass(currentTab === 'inicio')}>
                  <Home className="w-4 h-4" />
                  <span>Inicio</span>
                </Link>
              )}

              {canAccessAsistencia && (onTabChange ? (
                <button
                  type="button"
                  onClick={() => onTabChange('asistencias')}
                  className={desktopItemClass(currentTab === 'asistencias')}
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>Asistencias</span>
                </button>
              ) : (
                <Link href="/asistencia" className={desktopItemClass(currentTab === 'asistencias')}>
                  <CalendarCheck className="w-4 h-4" />
                  <span>Asistencias</span>
                </Link>
              ))}

              <Link href="/notas" className={desktopItemClass(currentTab === 'notas')}>
                <Award className="w-4 h-4" />
                <span>Notas</span>
              </Link>

              {canAccessGestion && (
                <Link href="/gestion" className={desktopItemClass(currentTab === 'gestion')}>
                  <GraduationCap className="w-4 h-4" />
                  <span>Gestión</span>
                </Link>
              )}

              {isAuthorizedGarita && (
                <Link href="/garita" className={desktopItemClass(currentTab === 'garita')}>
                  <ScanLine className="w-4 h-4" />
                  <span>Garita</span>
                </Link>
              )}
            </nav>
          </div>

          <UserBubbleMenu />
        </div>
      </header>

      {/* Barra de navegación inferior móvil */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom,0px)] flex items-stretch justify-around"
      >
        {onTabChange ? (
          <button
            type="button"
            onClick={() => onTabChange('inicio')}
            className={mobileItemClass(currentTab === 'inicio')}
          >
            {currentTab === 'inicio' && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-burgundy-900" />
            )}
            <Home className={`w-5 h-5 ${currentTab === 'inicio' ? 'stroke-[2.5]' : ''}`} />
            <span className={`text-[11px] leading-none ${currentTab === 'inicio' ? 'font-bold' : 'font-medium'}`}>
              Inicio
            </span>
          </button>
        ) : (
          <Link href="/dashboard" className={mobileItemClass(currentTab === 'inicio')}>
            {currentTab === 'inicio' && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-burgundy-900" />
            )}
            <Home className={`w-5 h-5 ${currentTab === 'inicio' ? 'stroke-[2.5]' : ''}`} />
            <span className={`text-[11px] leading-none ${currentTab === 'inicio' ? 'font-bold' : 'font-medium'}`}>
              Inicio
            </span>
          </Link>
        )}

        {canAccessAsistencia && (onTabChange ? (
          <button
            type="button"
            onClick={() => onTabChange('asistencias')}
            className={mobileItemClass(currentTab === 'asistencias')}
          >
            {currentTab === 'asistencias' && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-burgundy-900" />
            )}
            <CalendarCheck className={`w-5 h-5 ${currentTab === 'asistencias' ? 'stroke-[2.5]' : ''}`} />
            <span className={`text-[11px] leading-none ${currentTab === 'asistencias' ? 'font-bold' : 'font-medium'}`}>
              Asistencias
            </span>
          </button>
        ) : (
          <Link href="/asistencia" className={mobileItemClass(currentTab === 'asistencias')}>
            {currentTab === 'asistencias' && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-burgundy-900" />
            )}
            <CalendarCheck className={`w-5 h-5 ${currentTab === 'asistencias' ? 'stroke-[2.5]' : ''}`} />
            <span className={`text-[11px] leading-none ${currentTab === 'asistencias' ? 'font-bold' : 'font-medium'}`}>
              Asistencias
            </span>
          </Link>
        ))}

        <Link href="/notas" className={mobileItemClass(currentTab === 'notas')}>
          {currentTab === 'notas' && (
            <span className="absolute top-0 w-8 h-0.5 rounded-full bg-burgundy-900" />
          )}
          <Award className={`w-5 h-5 ${currentTab === 'notas' ? 'stroke-[2.5]' : ''}`} />
          <span className={`text-[11px] leading-none ${currentTab === 'notas' ? 'font-bold' : 'font-medium'}`}>
            Notas
          </span>
        </Link>

        {canAccessGestion && (
          <Link href="/gestion" className={mobileItemClass(currentTab === 'gestion')}>
            {currentTab === 'gestion' && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-burgundy-900" />
            )}
            <GraduationCap className={`w-5 h-5 ${currentTab === 'gestion' ? 'stroke-[2.5]' : ''}`} />
            <span className={`text-[11px] leading-none ${currentTab === 'gestion' ? 'font-bold' : 'font-medium'}`}>
              Gestión
            </span>
          </Link>
        )}

        {isAuthorizedGarita && (
          <Link href="/garita" className={mobileItemClass(currentTab === 'garita')}>
            {currentTab === 'garita' && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-burgundy-900" />
            )}
            <ScanLine className={`w-5 h-5 ${currentTab === 'garita' ? 'stroke-[2.5]' : ''}`} />
            <span className={`text-[11px] leading-none ${currentTab === 'garita' ? 'font-bold' : 'font-medium'}`}>
              Garita
            </span>
          </Link>
        )}
      </nav>
    </>
  );
};
