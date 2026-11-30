'use client';

import React, { useState } from 'react';
import { AttendanceRecord } from '../types';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  CheckCheck,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';

interface Props {
  attendanceRecords: AttendanceRecord[];
  studentName?: string;
  studentDni?: string;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const AttendanceMonthCalendar: React.FC<Props> = ({
  attendanceRecords,
}) => {
  const today = new Date();
  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth()); // 0-11
  const [selectedDayRecord, setSelectedDayRecord] = useState<AttendanceRecord | null>(null);
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [isSelectingMonth, setIsSelectingMonth] = useState<boolean>(false);

  // Navegación de mes
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((prev) => prev - 1);
    } else {
      setCurrentMonth((prev) => prev - 1);
    }
    setSelectedDayRecord(null);
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((prev) => prev + 1);
    } else {
      setCurrentMonth((prev) => prev + 1);
    }
    setSelectedDayRecord(null);
  };

  const handleGoToday = () => {
    setCurrentMonth(today.getMonth());
    setCurrentYear(today.getFullYear());
    setSelectedDayRecord(null);
  };

  // Días del mes
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  let startDayOfWeek = firstDayOfMonth.getDay() - 1;
  if (startDayOfWeek === -1) startDayOfWeek = 6;

  // Filtrar asistencias del mes actual (normalizando fecha a YYYY-MM)
  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  const monthAttendance = attendanceRecords.filter((rec) => rec.date?.startsWith(monthPrefix));

  // Estadísticas del mes
  const totalPresente = monthAttendance.filter((r) => r.status === 'PRESENTE').length;
  const totalTardanza = monthAttendance.filter((r) => r.status === 'TARDANZA').length;
  const totalSalidas = monthAttendance.filter((r) => Boolean(r.exitTime)).length;

  const todayDateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
      
      {/* 1. CABECERA LIMPIA: TÍTULO DEL MES Y NAVEGACIÓN DIRECTA */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
        <button
          type="button"
          onClick={() => setIsSelectingMonth((prev) => !prev)}
          className="min-h-11 flex items-center gap-2 text-lg sm:text-xl font-black text-slate-900 hover:text-burgundy-800 transition cursor-pointer"
        >
          <span>{MONTH_NAMES[currentMonth]} {currentYear}</span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
              isSelectingMonth ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleGoToday}
            className="min-h-11 px-3.5 text-sm font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
          >
            Hoy
          </button>
          
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={handlePrevMonth}
              title="Mes anterior"
              aria-label="Mes anterior"
              className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              title="Mes siguiente"
              aria-label="Mes siguiente"
              className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Selector desplegable de meses (solo cuando se hace clic en el nombre) */}
      {isSelectingMonth && (
        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
            {MONTH_NAMES.map((mName, idx) => {
              const isSelectedMonth = idx === currentMonth;
              const isRealCurrentMonth = idx === today.getMonth() && currentYear === today.getFullYear();

              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => {
                    setCurrentMonth(idx);
                    setSelectedDayRecord(null);
                    setIsSelectingMonth(false);
                  }}
                  className={`min-h-11 px-3 py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-center cursor-pointer ${
                    isSelectedMonth
                      ? 'bg-burgundy-900 text-white'
                      : isRealCurrentMonth
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-white text-slate-700 hover:bg-slate-200/80 border border-slate-200'
                  }`}
                >
                  <span>{mName}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. RESUMEN COMPACTO */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-sm font-semibold text-slate-700 py-1">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span>{totalPresente} puntuales</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span>{totalTardanza} tardanzas</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-lionGold-500" />
          <span>{totalSalidas} salidas</span>
        </span>
      </div>

      {/* 3. GRILLA COMPACTA DEL MES */}
      <div className="space-y-1">
        <div className="grid grid-cols-7 text-center font-bold text-xs text-slate-400 uppercase py-1 border-b border-slate-100">
          {DAY_NAMES.map((name, idx) => (
            <div key={idx} className={idx >= 5 ? 'text-slate-300' : ''}>
              {name}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: startDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} className="h-11 sm:h-12 rounded-xl bg-slate-50/40 opacity-20" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const dateStr = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
            const record = monthAttendance.find((rec) => rec.date === dateStr);
            const isToday = dateStr === todayDateStr;
            const isSelected = dateStr === selectedDateStr;
            const hasMarked = Boolean(record);
            const isLate = record?.status === 'TARDANZA';
            const hasExit = Boolean(record?.exitTime);

            return (
              <div
                key={dayNum}
                onClick={() => {
                  setSelectedDateStr(dateStr);
                  setSelectedDayRecord(record || null);
                }}
                className={`h-11 sm:h-12 p-1 rounded-xl border transition-all cursor-pointer flex flex-col justify-between relative ${
                  isSelected
                    ? 'border-burgundy-900 bg-burgundy-50 ring-2 ring-burgundy-800'
                    : isToday
                    ? 'border-lionGold-500 bg-amber-50/50'
                    : 'border-slate-200/80 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between leading-none">
                  <span className={`text-xs font-bold ${isToday ? 'text-burgundy-900 font-black' : 'text-slate-600'}`}>
                    {dayNum}
                  </span>
                  {isToday && (
                    <span className="w-1.5 h-1.5 rounded-full bg-lionGold-500" />
                  )}
                </div>

                <div className="flex items-center justify-center my-auto">
                  {hasMarked ? (
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-white font-black shadow-sm ${
                        isLate ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}
                    >
                      {hasExit ? (
                        <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        <Check className="w-3 h-3 stroke-[3]" />
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-200">•</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. DETALLE DEL DÍA SELECCIONADO */}
      {selectedDayRecord ? (
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="font-bold text-slate-900 text-sm">
              {selectedDayRecord.date}
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  selectedDayRecord.status === 'PRESENTE'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {selectedDayRecord.status === 'PRESENTE' ? 'Puntual' : 'Tardanza'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDayRecord(null);
                  setSelectedDateStr(null);
                }}
                aria-label="Cerrar detalle"
                className="min-h-9 min-w-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center gap-2.5">
              <LogIn className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-500 block">Ingreso</span>
                <span className="font-mono font-bold text-sm text-slate-900">
                  {selectedDayRecord.time || '—'}
                </span>
              </div>
            </div>

            <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center gap-2.5">
              <LogOut className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-500 block">Salida</span>
                <span className="font-mono font-bold text-sm text-slate-900">
                  {selectedDayRecord.exitTime || 'Pendiente'}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : selectedDateStr ? (
        <div className="bg-slate-50 border border-slate-200 text-slate-600 px-3.5 py-3 rounded-xl text-sm flex items-center justify-between gap-2">
          <span className="font-mono font-bold text-slate-800">{selectedDateStr}</span>
          <span className="text-xs text-slate-500">Sin registro</span>
        </div>
      ) : null}

    </div>
  );
};
