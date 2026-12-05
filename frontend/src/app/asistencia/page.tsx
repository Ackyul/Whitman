'use client';

import React from 'react';
import Link from 'next/link';
import { useWhitman } from '../../context/WhitmanContext';
import { AttendanceLive } from '../../components/AttendanceLive';
import { AttendanceMonthCalendar } from '../../components/AttendanceMonthCalendar';
import { AttendanceTablePaginated } from '../../components/AttendanceTablePaginated';
import {
  Check,
  Clock,
  Calendar,
  ArrowRight,
  ArrowLeft,
  LogIn,
  LogOut,
  Lock,
  Users,
} from 'lucide-react';

export default function AsistenciaRoute() {
  const {
    attendance,
    students,
    stats,
    refreshData,
    loading,
    currentUser,
    currentRole,
    linkedStudents,
  } = useWhitman();

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-burgundy-800 border-t-transparent rounded-full mx-auto mb-3" />
        <p className="text-sm font-bold text-slate-700">Cargando asistencia...</p>
      </div>
    );
  }

  // 0. BLOQUEO SI NO HAY SESIÓN ACTIVA
  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-burgundy-50 text-burgundy-900 flex items-center justify-center mx-auto border border-burgundy-200">
          <Lock className="w-8 h-8 text-burgundy-800" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">
            Inicia sesión
          </h1>
          <p className="text-sm text-slate-500">
            Ingresa con tu DNI para consultar asistencias.
          </p>
        </div>
        <Link
          href="/login"
          className="w-full min-h-11 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-4 py-3 rounded-xl transition flex items-center justify-center gap-2 text-sm"
        >
          <span>Ir a iniciar sesión</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const activeRole = currentRole || currentUser.role;

  // 1. VISTA PARA EL PADRE DE FAMILIA / APODERADO (sin foto del alumno)
  if (activeRole === 'PADRE') {
    const student = linkedStudents.length > 0 ? linkedStudents[0] : null;
    const studentAttendance = attendance.filter(
      (a) => a.userId === student?.id || a.userDni === student?.dni
    );
    const today = new Date().toISOString().split('T')[0];
    const todayRecord = studentAttendance.find((a) => a.date === today);

    return (
      <div className="space-y-4">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">
          Asistencia
        </h1>

        {student ? (
          <>
            {/* Resumen del alumno y estado de hoy */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{student.name}</h2>
                  <p className="text-xs text-slate-500">
                    {student.level === 'ACADEMIA' ? 'Academia' : 'Colegio'} · {student.gradeOrClass}
                  </p>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    todayRecord
                      ? todayRecord.status === 'PRESENTE'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {todayRecord
                    ? todayRecord.status === 'PRESENTE'
                      ? 'Puntual hoy'
                      : 'Tardanza hoy'
                    : 'Sin ingreso hoy'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      todayRecord
                        ? todayRecord.status === 'PRESENTE'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    <LogIn className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Ingreso de hoy</p>
                    <p className="text-sm font-bold text-slate-900 font-mono">
                      {todayRecord ? todayRecord.time : <span className="font-sans font-medium text-slate-500">Pendiente</span>}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      todayRecord?.exitTime
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    <LogOut className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Salida de hoy</p>
                    <p className="text-sm font-bold text-slate-900 font-mono">
                      {todayRecord?.exitTime ? (
                        todayRecord.exitTime
                      ) : (
                        <span className="font-sans font-medium text-slate-500">
                          {todayRecord ? 'En clases' : 'Pendiente'}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Calendario mensual */}
            <AttendanceMonthCalendar
              attendanceRecords={studentAttendance}
              studentName={student.name}
              studentDni={student.dni}
            />

            {/* Historial paginado */}
            <AttendanceTablePaginated
              records={studentAttendance}
              title="Historial"
            />
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 space-y-2">
            <Users className="w-8 h-8 mx-auto" />
            <p className="text-sm text-slate-600">No hay alumnos vinculados a esta cuenta.</p>
          </div>
        )}
      </div>
    );
  }

  // Helper para calcular los días de la semana actual (Lunes a Sábado)
  const getDaysOfCurrentWeek = () => {
    const d = new Date();
    const day = d.getDay();
    const diffToMonday = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d);
    monday.setDate(diffToMonday);

    const weekDays = [];
    const dayLabels = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    for (let i = 0; i < 6; i++) {
      const current = new Date(monday);
      current.setDate(monday.getDate() + i);
      const dateStr = current.toISOString().split('T')[0];
      weekDays.push({
        label: dayLabels[i],
        dateStr,
        dayNum: current.getDate(),
        monthNum: current.getMonth() + 1,
      });
    }
    return weekDays;
  };

  // 2. VISTA PARA EL ALUMNO
  if (activeRole === 'ALUMNO') {
    const studentAttendance = attendance.filter(
      (a) => a.userId === currentUser.id || a.userDni === currentUser.dni
    );
    const today = new Date().toISOString().split('T')[0];
    const todayRecord = studentAttendance.find((a) => a.date === today);
    const currentWeekDays = getDaysOfCurrentWeek();

    return (
      <div className="space-y-4">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">
          Mi asistencia
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Izquierda: Calendario mensual */}
          <div className="lg:col-span-7">
            <AttendanceMonthCalendar
              attendanceRecords={studentAttendance}
              studentName={currentUser.name}
              studentDni={currentUser.dni}
            />
          </div>

          {/* Derecha: Hoy + Esta semana */}
          <div className="lg:col-span-5 space-y-4">
            {/* Hoy */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">Hoy</h2>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    todayRecord
                      ? todayRecord.status === 'PRESENTE'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {todayRecord
                    ? todayRecord.status === 'PRESENTE'
                      ? 'Puntual'
                      : 'Tardanza'
                    : 'Pendiente'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      todayRecord
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {todayRecord ? <LogIn className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Ingreso</p>
                    <p className="text-sm font-bold font-mono text-slate-900">
                      {todayRecord ? todayRecord.time : <span className="font-sans font-medium text-slate-500">—</span>}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      todayRecord?.exitTime
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {todayRecord?.exitTime ? <LogOut className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Salida</p>
                    <p className="text-sm font-bold font-mono text-slate-900">
                      {todayRecord?.exitTime ? (
                        todayRecord.exitTime
                      ) : (
                        <span className="font-sans font-medium text-slate-500">
                          {todayRecord ? 'En clases' : '—'}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Esta semana */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-burgundy-900" />
                  <h2 className="text-base font-bold text-slate-900">Esta semana</h2>
                </div>
                <span className="text-xs text-slate-500">Lun – Sáb</span>
              </div>

              <div className="divide-y divide-slate-100">
                {currentWeekDays.map((item) => {
                  const rec = studentAttendance.find((r) => r.date === item.dateStr);
                  const isToday = item.dateStr === today;
                  const isFuture = item.dateStr > today;

                  return (
                    <div
                      key={item.dateStr}
                      className={`flex items-center justify-between py-2.5 px-2 rounded-xl text-sm ${
                        isToday ? 'bg-amber-50/70 font-bold' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            rec
                              ? rec.status === 'TARDANZA'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                              : isToday
                              ? 'bg-amber-400'
                              : 'bg-slate-300'
                          }`}
                        />
                        <span className="font-semibold text-slate-800">{item.label}</span>
                        <span className="text-xs text-slate-500 font-mono">
                          {item.dayNum}/{item.monthNum}
                        </span>
                      </div>

                      <div>
                        {rec ? (
                          <span
                            className={`inline-flex items-center gap-1 font-mono font-bold text-xs px-2.5 py-1 rounded-full ${
                              rec.status === 'TARDANZA'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>{rec.time?.slice(0, 5)}</span>
                          </span>
                        ) : isFuture ? (
                          <span className="text-xs text-slate-400">Pendiente</span>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Historial */}
        <AttendanceTablePaginated
          records={studentAttendance}
          title="Historial"
        />
      </div>
    );
  }

  // 3. VISTA PARA PERSONAL AUTORIZADO (COORDINADOR, SECRETARÍA, AUXILIAR, JEFE DE NORMAS, DIRECCIÓN)
  const canAccessStaffAttendance =
    activeRole === 'ADMIN' ||
    currentUser.hierarchy === 'DIRECTOR' ||
    currentUser.hierarchy === 'COORDINADOR' ||
    currentUser.hierarchy === 'SECRETARIO' ||
    currentUser.hierarchy === 'AUXILIAR' ||
    currentUser.hierarchy === 'JEFE_NORMAS' ||
    /secretar|coordinad|auxiliar|normas|director/i.test(currentUser.hierarchyTitle || '');

  if (!canAccessStaffAttendance) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-burgundy-100 text-burgundy-900 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-black text-slate-900">Acceso restringido</h1>
          <p className="text-sm text-slate-500">
            El módulo de asistencias solo está habilitado para Coordinación, Secretaría y Normas.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center gap-2 bg-burgundy-900 hover:bg-burgundy-800 text-white font-bold px-5 py-3 rounded-xl text-sm transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al inicio</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">
          Asistencia
        </h1>
        <Link
          href="/dashboard"
          className="min-h-11 inline-flex items-center gap-2 text-sm font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 px-4 py-2.5 rounded-xl transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Inicio</span>
        </Link>
      </div>

      <AttendanceLive
        records={attendance}
        students={students}
        stats={stats}
        onRefresh={refreshData}
      />
    </div>
  );
}
