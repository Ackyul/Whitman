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
      <div className="bg-white p-16 rounded-3xl text-center border border-slate-200 shadow-sm">
        <div className="animate-spin w-10 h-10 border-4 border-burgundy-800 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="font-bold text-slate-700">Cargando cursos y calificaciones...</p>
      </div>
    );
  }

  // BLOQUEO SI NO HAY SESIÓN ACTIVA
  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-6">
        <div className="w-20 h-20 rounded-3xl bg-burgundy-100 text-burgundy-900 flex items-center justify-center mx-auto border-2 border-burgundy-200 shadow-md">
          <Lock className="w-10 h-10 text-burgundy-800" />
        </div>
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-rose-700 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
            ÁREA PRIVADA
          </span>
          <h2 className="text-2xl font-black font-serif text-slate-900 mt-2">
            Inicia Sesión para Continuar
          </h2>
          <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1">
            Para consultar tus notas y boletines oficiales, ingresa con tu DNI.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/login"
            className="w-full bg-burgundy-800 hover:bg-burgundy-900 text-white font-black py-3 px-6 rounded-2xl shadow-lg transition flex items-center justify-center gap-2 text-sm"
          >
            <span>Ir a Iniciar Sesión</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-xs font-bold text-burgundy-900 bg-white border border-slate-200 px-3.5 py-2 rounded-xl shadow-sm hover:bg-burgundy-50 transition"
        >
          <ArrowLeft className="w-4 h-4 text-burgundy-800" />
          <span>Volver al Dashboard</span>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-serif">
            Boletín de Notas y Cursos por Grado
          </h1>
          <p className="text-xs text-slate-500">
            Registro oficial de cursos asignados por grado escolar, secciones y evaluaciones continuas.
          </p>
        </div>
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

