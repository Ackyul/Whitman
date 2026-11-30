'use client';

import React from 'react';
import Link from 'next/link';
import { useWhitman } from '../../context/WhitmanContext';
import { GradesManager } from '../../components/GradesManager';
import { ArrowLeft, Lock, ArrowRight } from 'lucide-react';

export default function NotasRoute() {
  const { grades, students, currentRole, currentUser, linkedStudents, refreshData, loading } = useWhitman();

  if (loading) {
    return (
      <div className="bg-white p-10 rounded-2xl text-center border border-slate-200">
        <div className="animate-spin w-10 h-10 border-4 border-burgundy-800 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-sm font-bold text-slate-700">Cargando notas...</p>
      </div>
    );
  }

  // BLOQUEO SI NO HAY SESIÓN ACTIVA
  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-burgundy-100 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8 text-burgundy-800" />
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900">Inicia sesión</h2>
        <Link
          href="/login"
          className="w-full bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 text-sm"
        >
          <span>Ir a iniciar sesión</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          aria-label="Volver al inicio"
          className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition"
        >
          <ArrowLeft className="w-5 h-5 text-burgundy-800" />
        </Link>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-serif">Notas</h1>
      </div>

      <GradesManager
        grades={grades}
        students={students}
        currentRole={currentRole}
        currentUser={currentUser}
        linkedStudents={linkedStudents}
        onRefresh={refreshData}
      />
    </div>
  );
}
