'use client';

import React from 'react';
import Link from 'next/link';
import { useWhitman } from '../../context/WhitmanContext';
import { UsersDirectory } from '../../components/UsersDirectory';
import { ArrowLeft } from 'lucide-react';

export default function UsuariosRoute() {
  const { users, currentRole, refreshData, loading } = useWhitman();

  if (loading) {
    return (
      <div className="bg-white p-10 rounded-2xl text-center border border-slate-200">
        <div className="animate-spin w-8 h-8 border-4 border-burgundy-900 border-t-transparent rounded-full mx-auto mb-3" />
        <p className="text-sm font-bold text-slate-700">Cargando directorio...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">
          Directorio
        </h1>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 px-3.5 py-2.5 min-h-11 rounded-xl transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Inicio</span>
        </Link>
      </div>

      <UsersDirectory
        users={users}
        currentRole={currentRole}
        onRefresh={refreshData}
      />
    </div>
  );
}

