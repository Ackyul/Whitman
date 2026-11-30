'use client';

import React, { useState } from 'react';
import { AttendanceRecord } from '../types';
import { Calendar, ChevronLeft, ChevronRight, LogIn, LogOut } from 'lucide-react';

interface Props {
  records: AttendanceRecord[];
  title?: string;
}

const methodLabel = (method?: string) =>
  method === 'DNI_MANUAL' ? 'DNI' : method === 'QR' ? 'Código' : method || '—';

export const AttendanceTablePaginated: React.FC<Props> = ({
  records,
  title = 'Historial',
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  // Formatear Día y Fecha en español (ej: "Martes, 03/11/2026")
  const formatDayAndDate = (dateStr: string): { dayName: string; formattedDate: string } => {
    if (!dateStr) return { dayName: '—', formattedDate: '—' };
    try {
      const parts = dateStr.split('-').map(Number);
      if (parts.length === 3) {
        const [year, month, day] = parts;
        const d = new Date(year, month - 1, day);
        const dayName = d.toLocaleDateString('es-PE', { weekday: 'long' });
        const capitalizedDay = dayName.charAt(0).toUpperCase() + dayName.slice(1);
        const formattedDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
        return {
          dayName: capitalizedDay,
          formattedDate,
        };
      }
    } catch {
      // fallback
    }
    return { dayName: 'Día', formattedDate: dateStr };
  };

  // Ordenar los registros por fecha y hora descendente (el más reciente primero)
  const sortedRecords = [...records].sort((a, b) => {
    const dateTimeA = `${a.date}T${a.time || '00:00:00'}`;
    const dateTimeB = `${b.date}T${b.time || '00:00:00'}`;
    return dateTimeB.localeCompare(dateTimeA);
  });

  const totalRecords = sortedRecords.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;

  // Asegurar página válida
  const validPage = Math.min(Math.max(currentPage, 1), totalPages);
  const startIndex = (validPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalRecords);
  const currentRecords = sortedRecords.slice(startIndex, endIndex);

  const statusPill = (status: string) => {
    const isLate = status === 'TARDANZA';
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${
          isLate ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
        }`}
      >
        <span className={`w-2 h-2 rounded-full ${isLate ? 'bg-amber-500' : 'bg-emerald-600'}`} />
        {isLate ? 'Tardanza' : 'Puntual'}
      </span>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
      {/* Cabecera */}
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {totalRecords > 0 && (
          <span className="text-xs text-slate-500">
            {startIndex + 1}-{endIndex} de {totalRecords}
          </span>
        )}
      </div>

      {currentRecords.length === 0 ? (
        <div className="py-10 text-center text-slate-400 space-y-2">
          <Calendar className="w-8 h-8 mx-auto" />
          <p className="text-sm">Sin registros todavía.</p>
        </div>
      ) : (
        <>
          {/* Móvil: tarjetas */}
          <ul className="md:hidden divide-y divide-slate-100">
            {currentRecords.map((rec) => {
              const { dayName, formattedDate } = formatDayAndDate(rec.date);
              return (
                <li key={rec.id} className="py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{dayName}</p>
                      <p className="text-xs text-slate-500">{formattedDate}</p>
                    </div>
                    {statusPill(rec.status)}
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-800">
                      <LogIn className="w-4 h-4 text-emerald-600" />
                      {rec.time || '—'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-800">
                      <LogOut className="w-4 h-4 text-amber-600" />
                      {rec.exitTime || <span className="font-sans font-normal text-slate-400">Pendiente</span>}
                    </span>
                  </div>
                  {rec.notes && <p className="text-xs text-slate-500">{rec.notes}</p>}
                </li>
              );
            })}
          </ul>

          {/* Escritorio: tabla */}
          <div className="hidden md:block">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="text-xs font-bold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Ingreso</th>
                  <th className="px-3 py-3">Salida</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-3 py-3">Método</th>
                  <th className="px-3 py-3">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentRecords.map((rec) => {
                  const { dayName, formattedDate } = formatDayAndDate(rec.date);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="px-3 py-3">
                        <span className="font-bold text-slate-900">{dayName}</span>{' '}
                        <span className="text-slate-500">{formattedDate}</span>
                      </td>
                      <td className="px-3 py-3 font-mono font-bold text-slate-800">{rec.time || '—'}</td>
                      <td className="px-3 py-3 font-mono font-bold text-slate-800">
                        {rec.exitTime || <span className="font-sans font-normal text-slate-400">Pendiente</span>}
                      </td>
                      <td className="px-3 py-3">{statusPill(rec.status)}</td>
                      <td className="px-3 py-3">{methodLabel(rec.method)}</td>
                      <td className="px-3 py-3 text-slate-500 max-w-xs truncate">{rec.notes || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Paginación */}
      {totalPages > 1 && (
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={validPage === 1}
            className="min-h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>
          <span className="text-sm text-slate-600">
            {validPage} / {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={validPage === totalPages}
            className="min-h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
          >
            <span>Siguiente</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
